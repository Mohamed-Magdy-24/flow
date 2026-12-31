import { describe, expect, it } from 'vitest';
import {
  canView, deniedSiteIds, hasSiteAccess, resolveScopeIds, resolveScopeSiteIds,
  scopeAllowsSite, siteScope, visibleSiteIds, type Principal,
} from '../../src/domain/authorization.js';
import type { RoleCode } from '../../src/domain/roles.js';
import type { Rule } from '../../src/domain/rules/rule.js';
import { tenantSiteGuc } from '../../src/shared/tenant-context.js';
import { personRule, rulesForRoles } from './support/rules.js';

const SITE_WIDE = new Set(['factory_manager', 'cfo', 'gm', 'administrator']);
const principal = (over: Partial<Principal> & { roles: RoleCode[] }): Principal => {
  const siteIds = over.siteIds ?? ['s1'];
  const id = over.id ?? 'p';
  const rules = [
    ...rulesForRoles(over.roles),
    ...siteIds.map((siteId) => personRule(id, { action: 'factory.access', kind: 'factory', siteId })),
    ...(over.rules ?? []),
  ];
  return {
    id, siteIds, departmentId: null, managedDepartmentIds: [],
    roleFlags: {
      allSites: over.roles.some((r) => ['cfo', 'gm', 'administrator'].includes(r)),
      siteWideView: over.roles.some((r) => SITE_WIDE.has(r)),
      topApprover: over.roles.some((r) => ['cfo', 'gm'].includes(r)),
      skipsApproval: over.roles.some((r) => ['cfo', 'gm', 'administrator'].includes(r)),
    },
    ...over, rules,
  };
};
const deny = (siteId: string, extra: object = {}): Rule =>
  personRule('p', { action: 'visibility.otherFactories', effect: 'deny', kind: 'factory', siteId, ...extra });
const doc = (siteId: string, departmentId: string | null = null) =>
  ({ creatorId: 'x', siteId, departmentId, status: 'IN_REVIEW' });

describe('site scope deny handling', () => {
  it('a factory-scoped deny closes that factory for an all-site role: allExcept', () => {
    const p = principal({ roles: ['cfo'], rules: [deny('s2')] });
    expect(siteScope(p)).toEqual({ kind: 'allExcept', excludedIds: ['s2'] });
    expect(hasSiteAccess(p, 's2')).toBe(false);
    expect(hasSiteAccess(p, 's3')).toBe(true);
    expect(canView(p, doc('s2'))).toBe(false);
    expect(canView(p, doc('s3'))).toBe(true);
    expect(deniedSiteIds(p)).toEqual(['s2']);
    // The legacy list shape cannot write allExcept, so it fails closed.
    expect(visibleSiteIds(p)).toEqual([]);
    expect(resolveScopeIds(siteScope(p), ['s1', 's2', 's3'])).toEqual(['s1', 's3']);
    expect(scopeAllowsSite(siteScope(p), null)).toBe(true);
  });

  it('a hard deny wins over assignment and role allow alike', () => {
    const p = principal({
      roles: ['cfo'],
      rules: [personRule('p', { action: 'factory.access', effect: 'deny', hardDeny: true })],
    });
    expect(siteScope(p)).toEqual({ kind: 'sites', ids: [] });
    expect(hasSiteAccess(p, 's1')).toBe(false);
    expect(canView(p, doc('s1'))).toBe(false);
  });

  it('a scoped deny beats a scoped allow for the same factory, and an expired allow grants nothing', () => {
    const both = principal({
      roles: ['standard_user'],
      rules: [
        personRule('p', { action: 'visibility.otherFactories', kind: 'factory', siteId: 's2' }),
        deny('s2'),
      ],
    });
    expect(siteScope(both)).toEqual({ kind: 'sites', ids: ['s1'] });
    expect(hasSiteAccess(both, 's2')).toBe(false);

    const expired = principal({
      roles: ['standard_user'],
      rules: [personRule('p', {
        action: 'visibility.otherFactories', kind: 'factory', siteId: 's2',
        expiresAt: '2000-01-01T00:00:00.000Z',
      })],
    });
    expect(siteScope(expired)).toEqual({ kind: 'sites', ids: ['s1'] });
  });

  it('an expired deny does not close a factory', () => {
    const p = principal({ roles: ['cfo'], rules: [deny('s2', { expiresAt: '2000-01-01T00:00:00.000Z' })] });
    expect(siteScope(p)).toEqual({ kind: 'all' });
    expect(hasSiteAccess(p, 's2')).toBe(true);
  });

  it('a global visibility deny confines an all-site role to its own factory', () => {
    const p = principal({
      roles: ['cfo'],
      rules: [personRule('p', { action: 'visibility.otherFactories', effect: 'deny' })],
    });
    expect(siteScope(p)).toEqual({ kind: 'sites', ids: ['s1'] });
    expect(canView(p, doc('s1'))).toBe(true);
    expect(canView(p, doc('s2'))).toBe(false);
  });

  it('a scoped deny on the assigned factory removes even site-wide view of it', () => {
    const p = principal({ roles: ['factory_manager'], rules: [deny('s1')] });
    expect(siteScope(p)).toEqual({ kind: 'sites', ids: [] });
    expect(canView(p, doc('s1'))).toBe(false);
    expect(deniedSiteIds(p)).toEqual(['s1']);
  });

  it('specificity decides: a person allow beats an everyone deny, a role allow beats an everyone factory deny', () => {
    const everyoneDeny: Rule = {
      ...personRule('p', { action: 'visibility.otherFactories', effect: 'deny' }),
      subject: { kind: 'everyone', userId: null, roleCode: null, siteId: null, departmentId: null },
    };
    const granted = principal({
      roles: ['standard_user'],
      rules: [everyoneDeny, personRule('p', { action: 'visibility.otherFactories', kind: 'factory', siteId: 's2' })],
    });
    expect(hasSiteAccess(granted, 's2')).toBe(true);
    expect(siteScope(granted)).toEqual({ kind: 'sites', ids: ['s1', 's2'] });

    const cfo = principal({
      roles: ['cfo'],
      rules: [{ ...deny('s2'), subject: { kind: 'everyone', userId: null, roleCode: null, siteId: null, departmentId: null } }],
    });
    expect(siteScope(cfo)).toEqual({ kind: 'all' });
  });

  it('conditions decide: a conditional deny closes only while its condition holds', () => {
    const holds = principal({
      roles: ['cfo'],
      rules: [{ ...deny('s2'), condition: { fact: 'now', op: 'lt', value: '2999-01-01T00:00:00.000Z' } }],
    });
    expect(siteScope(holds)).toEqual({ kind: 'allExcept', excludedIds: ['s2'] });
    const lapsed = principal({
      roles: ['cfo'],
      rules: [{ ...deny('s2'), condition: { fact: 'now', op: 'lt', value: '2000-01-01T00:00:00.000Z' } }],
    });
    expect(siteScope(lapsed)).toEqual({ kind: 'all' });

    const factoryCondition = principal({
      roles: ['standard_user'],
      rules: [{
        ...personRule('p', { action: 'visibility.otherFactories', kind: 'factory', siteId: 's2' }),
        condition: { fact: 'paper.factory', op: 'eq', value: 's2' },
      }],
    });
    expect(hasSiteAccess(factoryCondition, 's2')).toBe(true);
  });

  it('a factory.access allow opens exactly that factory, and a wildcard deny closes one', () => {
    const p = principal({
      roles: ['standard_user'],
      rules: [personRule('p', { action: 'factory.access', kind: 'factory', siteId: 's2' })],
    });
    expect(siteScope(p)).toEqual({ kind: 'sites', ids: ['s1', 's2'] });
    expect(canView(p, doc('s2'))).toBe(true);
    expect(canView(p, doc('s1'))).toBe(false);

    const cfo = principal({
      roles: ['cfo'],
      rules: [personRule('p', { action: '*', effect: 'deny', kind: 'factory', siteId: 's2' })],
    });
    expect(siteScope(cfo)).toEqual({ kind: 'allExcept', excludedIds: ['s2'] });
  });

  it('a denied factory stays closed through a managed-department scope', () => {
    const base = { roles: ['dept_manager'] as RoleCode[], managedDepartmentIds: ['d1'] };
    expect(canView(principal(base), doc('s2', 'd1'))).toBe(true);
    const denied = principal({ ...base, rules: [deny('s2')] });
    expect(canView(denied, doc('s2', 'd1'))).toBe(false);
  });

  it('resolves allExcept against the sites table and encodes it for RLS', async () => {
    const db = { query: async () => ({ rows: [{ id: 's1' }, { id: 's2' }, { id: 's3' }] }) };
    await expect(resolveScopeSiteIds(db, { kind: 'allExcept', excludedIds: ['s2'] })).resolves.toEqual(['s1', 's3']);
    await expect(resolveScopeSiteIds(db, { kind: 'all' })).resolves.toBeNull();
    await expect(resolveScopeSiteIds(db, { kind: 'sites', ids: ['s1'] })).resolves.toEqual(['s1']);
    expect(tenantSiteGuc({ userId: 'u', siteIds: 'all', excludedSiteIds: ['s2'] })).toBe('!s2');
    expect(tenantSiteGuc({ userId: 'u', siteIds: 'all' })).toBe('*');
    expect(tenantSiteGuc({ userId: 'u', siteIds: ['s1'] })).toBe('s1');
  });
});
