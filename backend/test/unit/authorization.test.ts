import { describe, expect, it } from 'vitest';
import { canActOnStep, canRelay, canView, viewScopes, type Principal } from '../../src/domain/authorization.js';
import type { RoleCode } from '../../src/domain/roles.js';
import { personRule, rulesForRoles } from './support/rules.js';

/** The flags migration 091 seeds for the system roles, folded as loadPrincipal folds them. */
const SITE_WIDE = new Set(['factory_manager', 'accounts_admin', 'accountant', 'accounts_supervisor', 'accounts_manager', 'finance_manager', 'treasury_manager', 'treasury_officer', 'cfo', 'gm', 'purchasing_manager', 'purchasing_officer', 'administrator']);
const ALL_SITES = new Set(['cfo', 'gm', 'administrator']);
const TOP = new Set(['cfo', 'gm']);
const flagsOf = (roles: readonly string[]) => ({
  allSites: roles.some((r) => ALL_SITES.has(r)),
  siteWideView: roles.some((r) => SITE_WIDE.has(r)),
  topApprover: roles.some((r) => TOP.has(r)),
  skipsApproval: roles.some((r) => ['cfo', 'gm', 'administrator'].includes(r)),
});

const principal = (over: Partial<Principal> & { roles: RoleCode[] }): Principal => {
  const siteIds = over.siteIds ?? ['s1'];
  const id = over.id ?? 'p';
  // What loadPrincipal writes for an account: its role rules, and one factory rule per assignment.
  const rules = [
    ...rulesForRoles(over.roles),
    ...siteIds.map((siteId) => personRule(id, { action: 'factory.access', kind: 'factory', siteId })),
    ...(over.rules ?? []),
  ];
  return { id, siteIds, departmentId: null, managedDepartmentIds: [], roleFlags: flagsOf(over.roles), ...over, rules };
};
const ctx = {
  creatorId: 'c',
  siteId: 's1',
  departmentManagerId: 'dm',
  priorApproverIds: [] as string[],
  paper: { id: 'doc-1', documentTypeId: 'type-1', departmentId: null, status: 'IN_REVIEW', amount: 100, stepNo: 1 },
};

describe('step authority', () => {
  const fixed = { roleCode: 'accountant' as const, resolver: 'fixed_role' };

  it('requires the step role and site access', () => {
    expect(canActOnStep(principal({ roles: ['accountant'] }), fixed, ctx)).toBe(true);
    expect(canActOnStep(principal({ roles: ['accountant'], siteIds: ['s2'] }), fixed, ctx)).toBe(false);
    expect(canActOnStep(principal({ roles: ['finance_manager'] }), fixed, ctx)).toBe(false);
  });

  it('CFO and GM have access to every factory', () => {
    const cfo = { roleCode: 'cfo' as const, resolver: 'fixed_role' };
    expect(canActOnStep(principal({ roles: ['cfo'], siteIds: [] }), cfo, ctx)).toBe(true);
  });

  it('stage 1 belongs to the creator department manager only', () => {
    const step = { roleCode: 'dept_manager' as const, resolver: 'creator_department_manager' };
    expect(canActOnStep(principal({ id: 'dm', roles: ['dept_manager'] }), step, ctx)).toBe(true);
    expect(canActOnStep(principal({ id: 'other', roles: ['dept_manager'] }), step, ctx)).toBe(false);
  });

  it('enforces segregation of duties', () => {
    expect(canActOnStep(principal({ id: 'c', roles: ['accountant'] }), fixed, ctx)).toBe(false);
    expect(canActOnStep(principal({ id: 'a', roles: ['accountant'] }), fixed, { ...ctx, priorApproverIds: ['a'] })).toBe(false);
  });
});

describe('visibility and creation', () => {
  it('standard users see only their own documents', () => {
    const p = principal({ id: 'me', roles: ['standard_user'] });
    expect(viewScopes(p)).toEqual([{ kind: 'own' }]);
    expect(canView(p, { creatorId: 'other', siteId: 's1', departmentId: null, status: 'IN_REVIEW' })).toBe(false);
  });

  it('department managers see their departments and factory managers their factory', () => {
    const dm = principal({ roles: ['dept_manager'], managedDepartmentIds: ['d1'] });
    expect(canView(dm, { creatorId: 'x', siteId: 's1', departmentId: 'd1', status: 'IN_REVIEW' })).toBe(true);
    expect(canView(dm, { creatorId: 'x', siteId: 's1', departmentId: 'd2', status: 'IN_REVIEW' })).toBe(false);
    const fm = principal({ roles: ['factory_manager'] });
    expect(canView(fm, { creatorId: 'x', siteId: 's1', departmentId: null, status: 'IN_REVIEW' })).toBe(true);
    expect(canView(fm, { creatorId: 'x', siteId: 's2', departmentId: null, status: 'IN_REVIEW' })).toBe(false);
  });

  it('nobody but the creator sees a draft', () => {
    const cfo = principal({ roles: ['cfo'], siteIds: [] });
    expect(canView(cfo, { creatorId: 'x', siteId: 's1', departmentId: null, status: 'DRAFT' })).toBe(false);
  });

  it('system admin sees no documents by default', () => {
    expect(viewScopes(principal({ roles: ['system_admin'] }))).toEqual([{ kind: 'own' }]);
  });

  it('a rule can open a stage to one person, and still cannot let them approve their own paper', () => {
    const step = { id: 'step-1', roleCode: 'accountant' as const, resolver: 'fixed_role' };
    const ctx = { creatorId: 'someone-else', siteId: 's1', departmentManagerId: null, priorApproverIds: [], paper: { id: 'doc-1', documentTypeId: 'type-1', departmentId: null, status: 'IN_REVIEW', amount: 100, stepNo: 1 } };
    const granted = principal({
      roles: ['accountant'],
      rules: [personRule('p', { action: 'documents.approve', kind: 'step', stepId: 'step-1' })],
    });

    // The rule on the stage is what allows the stage.
    expect(canActOnStep(granted, step, ctx)).toBe(true);

    // Segregation is a condition on the paper: no rule reaches it.
    expect(canActOnStep(granted, step, { ...ctx, creatorId: 'p' })).toBe(false);
    expect(canActOnStep(granted, step, { ...ctx, priorApproverIds: ['p'] })).toBe(false);
  });

  it('only Accounts Admin with factory access can relay', () => {
    expect(canRelay(principal({ roles: ['accounts_admin'] }), 's1')).toBe(true);
    expect(canRelay(principal({ roles: ['accounts_admin'] }), 's2')).toBe(false);
    expect(canRelay(principal({ roles: ['accountant'] }), 's1')).toBe(false);
  });

  it('a factory-scoped visibility allow opens exactly that factory for a standard user', () => {
    const p = principal({
      id: 'me',
      roles: ['standard_user'],
      rules: [personRule('me', { action: 'visibility.otherFactories', kind: 'factory', siteId: 's2' })],
    });
    expect(canView(p, { creatorId: 'x', siteId: 's2', departmentId: null, status: 'IN_REVIEW' })).toBe(true);
    // Own factory stays mine-only: the scoped allow does not widen it.
    expect(canView(p, { creatorId: 'x', siteId: 's1', departmentId: null, status: 'IN_REVIEW' })).toBe(false);
    expect(canView(p, { creatorId: 'x', siteId: 's3', departmentId: null, status: 'IN_REVIEW' })).toBe(false);
  });

  it('a global visibility deny confines an all-site role to its own factories', () => {
    const p = principal({
      roles: ['cfo'],
      siteIds: ['s1'],
      rules: [personRule('p', { action: 'visibility.otherFactories', effect: 'deny' })],
    });
    expect(canView(p, { creatorId: 'x', siteId: 's2', departmentId: null, status: 'IN_REVIEW' })).toBe(false);
    expect(canView(p, { creatorId: 'x', siteId: 's1', departmentId: null, status: 'IN_REVIEW' })).toBe(true);
  });
});
