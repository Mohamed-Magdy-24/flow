import { describe, expect, it } from 'vitest';
import { classifyPrivilegeChange } from '../../../src/domain/privilege-change/classify.js';
import { maker } from './helpers.js';

describe('account access, paper rights and access requests', () => {
  it('account access gains wait, losses land, department moves are unclassifiable', () => {
    const before = { roleCodes: ['standard_user'], typeCodes: ['CDV'], siteIds: ['site-1'], departmentId: 'dept-1' };
    const base = { kind: 'account-access' as const, ...maker, targetUserId: 'employee', before };
    expect(classifyPrivilegeChange({ ...base, after: { ...before, roleCodes: ['standard_user', 'accountant'] } }).decision).toBe('pending');
    expect(classifyPrivilegeChange({ ...base, after: { ...before, typeCodes: [] } }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ ...base, after: { ...before, departmentId: 'dept-2' } }).classification).toBe('unclassifiable');
    expect(classifyPrivilegeChange({ ...base, after: { ...before, departmentId: null } }).decision).toBe('immediate');
  });

  it('paper rights added wait, removed land, unknown rights are unclassifiable', () => {
    const grant = { permission: 'papers.send', siteId: 'site-1', counterpartSiteId: 'site-2' };
    const base = { kind: 'paper-permissions' as const, ...maker, targetUserId: 'employee' };
    expect(classifyPrivilegeChange({ ...base, before: [], after: [grant] }).decision).toBe('pending');
    expect(classifyPrivilegeChange({ ...base, before: [grant], after: [] }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ ...base, before: [], after: [{ ...grant, permission: 'papers.fly' }] }).classification).toBe('unclassifiable');
  });

  it('granting as asked or less lands; beyond the ask waits', () => {
    const asked = { roleCodes: ['accountant'], typeCodes: ['CDV'], siteIds: [], capabilityKeys: [] };
    const base = { kind: 'access-request' as const, ...maker, requesterId: 'employee', asked };
    expect(classifyPrivilegeChange({ ...base, grantedAdditions: asked }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ ...base, grantedAdditions: { ...asked, roleCodes: [] } }).decision).toBe('immediate');
    const beyond = classifyPrivilegeChange({ ...base, grantedAdditions: { ...asked, capabilityKeys: ['admin.audit'] } });
    expect(beyond.decision).toBe('pending');
    expect(beyond.beneficiaryUserIds).toEqual(['employee']);
    expect(beyond.reasons.some((r) => r.startsWith('access-request:beyond-ask'))).toBe(true);
    // A removal bundled with an excess waits with it.
    const mixed = classifyPrivilegeChange({
      ...base,
      grantedAdditions: { ...asked, typeCodes: ['CDV', 'PR'] },
      removals: { siteIds: ['site-1'] },
    });
    expect(mixed.decision).toBe('pending');
    // Top roles never ride a request, even if asked.
    expect(classifyPrivilegeChange({ ...base, asked: { ...asked, roleCodes: ['cfo'] }, grantedAdditions: { ...asked, roleCodes: ['cfo'] } }).decision).toBe('pending');
  });
});
