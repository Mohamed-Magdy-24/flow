import { describe, expect, it } from 'vitest';
import { classifyPrivilegeChange } from '../../../src/domain/privilege-change/classify.js';
import { maker } from './helpers.js';

describe('role and capability classification', () => {
  const roleSnap = (over = {}) => ({
    code: 'auditor', active: true, allSites: false, siteWideView: false, topApprover: false,
    adminGrantOnly: false, signupOffered: false, claimScope: 'none' as const, capabilities: ['reports.dashboards'],
    ...over,
  });

  it('a new privileged role waits; an empty inactive shell lands', () => {
    expect(classifyPrivilegeChange({ kind: 'role', ...maker, before: null, after: roleSnap() }).decision).toBe('pending');
    expect(classifyPrivilegeChange({ kind: 'role', ...maker, before: null, after: roleSnap({ active: false, capabilities: [] }) }).decision).toBe('immediate');
  });

  it('capability and flag gains wait, losses land, guards invert', () => {
    expect(classifyPrivilegeChange({ kind: 'role', ...maker, before: roleSnap(), after: roleSnap({ capabilities: ['reports.dashboards', 'admin.audit'] }) }).decision).toBe('pending');
    expect(classifyPrivilegeChange({ kind: 'role', ...maker, before: roleSnap(), after: roleSnap({ capabilities: [] }) }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ kind: 'role', ...maker, before: roleSnap(), after: roleSnap({ topApprover: true }) }).decision).toBe('pending');
    expect(classifyPrivilegeChange({ kind: 'role', ...maker, before: roleSnap(), after: roleSnap({ adminGrantOnly: true }) }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ kind: 'role', ...maker, before: roleSnap({ adminGrantOnly: true }), after: roleSnap() }).decision).toBe('pending');
    expect(classifyPrivilegeChange({ kind: 'role', ...maker, before: roleSnap({ claimScope: 'global' }), after: roleSnap() }).decision).toBe('pending');
    expect(classifyPrivilegeChange({ kind: 'role', ...maker, before: roleSnap(), after: roleSnap({ claimScope: 'global' }) }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ kind: 'role', ...maker, before: roleSnap(), after: roleSnap({ capabilities: ['nope.nope'] }) }).classification).toBe('unclassifiable');
  });

  it('capability overrides: allow added / deny removed wait, the mirror lands', () => {
    const allow = { key: 'reports.dashboards', effect: 'allow' as const, siteId: null, departmentId: null, expiresAt: null };
    const deny = { ...allow, effect: 'deny' as const };
    const base = { kind: 'capability' as const, ...maker, targetUserId: 'employee' };
    expect(classifyPrivilegeChange({ ...base, before: [], after: [allow] }).decision).toBe('pending');
    expect(classifyPrivilegeChange({ ...base, before: [allow], after: [] }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ ...base, before: [], after: [deny] }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ ...base, before: [deny], after: [] }).decision).toBe('pending');
    expect(classifyPrivilegeChange({ ...base, before: [deny], after: [allow] }).decision).toBe('pending');
    // Scope widening: factory allow becomes global allow.
    const scoped = { ...allow, siteId: 'site-1' };
    expect(classifyPrivilegeChange({ ...base, before: [scoped], after: [allow] }).decision).toBe('pending');
    const self = classifyPrivilegeChange({ kind: 'capability', ...maker, targetUserId: 'maker', before: [], after: [allow] });
    expect(self.selfBenefit).toBe(true);
  });
});
