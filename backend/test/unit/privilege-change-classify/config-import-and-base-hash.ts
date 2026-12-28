import { describe, expect, it } from 'vitest';
import { classifyPrivilegeChange, hashSnapshot } from '../../../src/domain/privilege-change/classify.js';
import { maker } from './helpers.js';

describe('config import classification', () => {
  const config = (over: {[key: string]: unknown} = {}) => ({
    accounts: [{ email: 'a@x.test', roleCodes: ['standard_user'], siteCodes: ['BNF'], typeCodes: [], capabilities: [] }],
    documentTypes: [{ code: 'CDV', enabled: true, creatorRoles: ['standard_user'], allowSelfPayment: false }],
    cycles: [{ code: 'main', steps: [{ stepNo: 1, roleCode: 'finance_manager', assigneeEmail: null }] }],
    factories: [{ code: 'BNF', active: true }],
    ...over,
  });
  const base = { kind: 'config-import' as const, ...maker, makerEmail: 'a@x.test' };

  it('an unchanged file is neutral; unreadable shapes wait', () => {
    expect(classifyPrivilegeChange({ ...base, before: config(), after: config() }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ ...base, before: config(), after: { accounts: 'nope' } }).classification).toBe('unclassifiable');
    expect(classifyPrivilegeChange({ ...base, before: null, after: config() }).decision).toBe('pending');
  });

  it('account gains, creator roles and self-payment wait; losses land', () => {
    const gained = config({ accounts: [{ email: 'a@x.test', roleCodes: ['standard_user', 'cfo'], siteCodes: ['BNF'], typeCodes: [], capabilities: [] }] });
    const c = classifyPrivilegeChange({ ...base, before: config(), after: gained });
    expect(c.decision).toBe('pending');
    expect(c.selfBenefit).toBe(true);
    const lost = config({ accounts: [{ email: 'a@x.test', roleCodes: [], siteCodes: [], typeCodes: [], capabilities: [] }] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: lost }).decision).toBe('immediate');
    const selfPay = config({ documentTypes: [{ code: 'CDV', enabled: true, creatorRoles: ['standard_user'], allowSelfPayment: true }] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: selfPay }).decision).toBe('pending');
    const creators = config({ documentTypes: [{ code: 'CDV', enabled: true, creatorRoles: ['standard_user', 'accountant'], allowSelfPayment: false }] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: creators }).decision).toBe('pending');
  });

  it('stage holder changes are unclassifiable; factory reactivation expands', () => {
    const holders = config({ cycles: [{ code: 'main', steps: [{ stepNo: 1, roleCode: 'cfo', assigneeEmail: null }] }] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: holders }).classification).toBe('unclassifiable');
    const off = config({ factories: [{ code: 'BNF', active: false }] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: off }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ ...base, before: off, after: config() }).decision).toBe('pending');
  });

  it('role definitions wait when they widen, land when they narrow or are absent', () => {
    const role = (over: {[key: string]: unknown} = {}) => ({
      code: 'reviewer', active: true, allSites: false, siteWideView: false, topApprover: false,
      adminGrantOnly: false, signupOffered: false, isDefault: false, claimScope: 'none',
      capabilities: ['documents.approve'], ...over,
    });
    const withRole = config({ roles: [role()] });
    // A new role carrying a capability is a bundle somebody can be handed.
    const created = classifyPrivilegeChange({ ...base, before: config(), after: withRole });
    expect(created.decision).toBe('pending');
    expect(created.reasons).toContain('config-import:role:created-with-privilege');
    // The same definition again is neutral, and a file without roles
    // leaves the catalogue alone rather than deleting it.
    expect(classifyPrivilegeChange({ ...base, before: withRole, after: withRole }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ ...base, before: withRole, after: config() }).decision).toBe('immediate');
    // Widening the bundle, lowering the grant guard, loosening the claim
    // scope and moving the default all wait; narrowing lands.
    const wider = config({ roles: [role({ capabilities: ['documents.approve', 'admin.configTransfer'] })] });
    expect(classifyPrivilegeChange({ ...base, before: withRole, after: wider }).decision).toBe('pending');
    const guarded = config({ roles: [role({ adminGrantOnly: true })] });
    expect(classifyPrivilegeChange({ ...base, before: guarded, after: withRole }).decision).toBe('pending');
    expect(classifyPrivilegeChange({ ...base, before: withRole, after: guarded }).decision).toBe('immediate');
    const claimed = config({ roles: [role({ claimScope: 'global' })] });
    expect(classifyPrivilegeChange({ ...base, before: claimed, after: withRole }).decision).toBe('pending');
    const moved = config({ roles: [role({ isDefault: true })] });
    expect(classifyPrivilegeChange({ ...base, before: withRole, after: moved }).classification).toBe('unclassifiable');
    const narrower = config({ roles: [role({ capabilities: [] })] });
    expect(classifyPrivilegeChange({ ...base, before: withRole, after: narrower }).decision).toBe('immediate');
    // An empty inactive shell grants nothing yet.
    const shell = config({ roles: [role({ active: false, capabilities: [] })] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: shell }).decision).toBe('immediate');
    // A maker holding the widened role benefits personally.
    const self = classifyPrivilegeChange({ ...base, makerRoles: ['reviewer'], before: withRole, after: wider });
    expect(self.selfBenefit).toBe(true);
  });
  it('paper rights wait when they widen, land when held, absent or unmentioned', () => {
    const grant = (over: {[key: string]: unknown} = {}) => ({
      email: 'b@x.test', permission: 'papers.receive', siteCode: 'BNF', counterpartSiteCode: null, ...over,
    });
    const withGrant = config({ paperPermissions: [grant()] });
    const created = classifyPrivilegeChange({ ...base, before: config(), after: withGrant });
    expect(created.decision).toBe('pending');
    expect(created.reasons).toContain('config-import:paper-permission-added:papers.receive');
    // The same right again is neutral; a file without the section, or one
    // naming no rights, leaves rights standing rather than removing them.
    expect(classifyPrivilegeChange({ ...base, before: withGrant, after: withGrant }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ ...base, before: withGrant, after: config() }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ ...base, before: withGrant, after: config({ paperPermissions: [] }) }).decision).toBe('immediate');
    // A route right is a new right too, and the maker granting themselves waits as self-benefit.
    const route = config({ paperPermissions: [grant({ permission: 'papers.send', counterpartSiteCode: 'RNF' })] });
    expect(classifyPrivilegeChange({ ...base, before: withGrant, after: route }).decision).toBe('pending');
    const self = config({ paperPermissions: [grant({ email: 'a@x.test' })] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: self }).selfBenefit).toBe(true);
    // A permission this installation does not know cannot be proven safe.
    const unknown = config({ paperPermissions: [grant({ permission: 'papers.fly' })] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: unknown }).classification).toBe('unclassifiable');
    const unreadable = config({ paperPermissions: [{ email: 'b@x.test' }] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: unreadable }).classification).toBe('unclassifiable');
  });
  it('delegations wait when new, land when held, absent or already ended', () => {
    const delegation = (over: {[key: string]: unknown} = {}) => ({
      delegatorEmail: 'b@x.test', delegateEmail: 'c@x.test',
      startsAt: '2999-01-01T00:00:00.000Z', endsAt: '2999-02-01T00:00:00.000Z', typeCodes: null, ...over,
    });
    const withDelegation = config({ delegations: [delegation()] });
    const created = classifyPrivilegeChange({ ...base, before: config(), after: withDelegation });
    expect(created.decision).toBe('pending');
    expect(created.reasons).toContain('config-import:delegation-added');
    expect(classifyPrivilegeChange({ ...base, before: withDelegation, after: withDelegation }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ ...base, before: withDelegation, after: config() }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ ...base, before: withDelegation, after: config({ delegations: [] }) }).decision).toBe('immediate');
    // One that has already ended grants nothing, and the maker as delegate is self-benefit.
    const ended = config({ delegations: [delegation({ startsAt: '2000-01-01T00:00:00.000Z', endsAt: '2000-02-01T00:00:00.000Z' })] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: ended }).decision).toBe('immediate');
    const self = config({ delegations: [delegation({ delegateEmail: 'a@x.test' })] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: self }).selfBenefit).toBe(true);
    const unreadable = config({ delegations: [{ delegatorEmail: 'b@x.test' }] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: unreadable }).classification).toBe('unclassifiable');
  });
  it('manual rules wait when they allow, land when they deny or are held', () => {
    const rule = (over: {[key: string]: unknown} = {}) => ({
      code: 'manual:reports.dashboards:person:abcd1234',
      subject: { kind: 'person', email: 'b@x.test', roleCode: null, department: null, siteCode: null },
      action: 'reports.dashboards',
      resource: { kind: 'global', siteCode: null, department: null, typeCode: null, cycleCode: null, stepNo: null, name: null, counterpartSiteCode: null },
      condition: null, effect: 'allow', hardDeny: false, priority: 0, expiresAt: null, note: null, ...over,
    });
    const withRule = config({ accessRules: [rule()] });
    const created = classifyPrivilegeChange({ ...base, before: config(), after: withRule });
    expect(created.decision).toBe('pending');
    expect(created.reasons).toContain('config-import:access-rule-allow-added:reports.dashboards');
    expect(classifyPrivilegeChange({ ...base, before: withRule, after: withRule }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ ...base, before: withRule, after: config() }).decision).toBe('immediate');
    // A deny only restricts; a broad deny on a checker capability risks lockout and waits.
    const deny = config({ accessRules: [rule({ effect: 'deny', hardDeny: true })] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: deny }).decision).toBe('immediate');
    const lockout = config({ accessRules: [rule({
      effect: 'deny', hardDeny: true, action: 'admin.configTransfer',
      subject: { kind: 'everyone', email: null, roleCode: null, department: null, siteCode: null },
    })] });
    const locked = classifyPrivilegeChange({ ...base, before: config(), after: lockout });
    expect(locked.decision).toBe('pending');
    expect(locked.lockoutRisk).toBe(true);
    // The same code naming different content, and an unknown action, cannot be proven safe.
    const changed = config({ accessRules: [rule({ priority: 5 })] });
    expect(classifyPrivilegeChange({ ...base, before: withRule, after: changed }).classification).toBe('unclassifiable');
    const unknown = config({ accessRules: [rule({ action: 'papers.fly' })] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: unknown }).classification).toBe('unclassifiable');
    // An expired allow decides nothing; the maker as subject is self-benefit.
    const expired = config({ accessRules: [rule({ expiresAt: '2000-01-01T00:00:00.000Z' })] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: expired }).decision).toBe('immediate');
    const self = config({ accessRules: [rule({
      subject: { kind: 'person', email: 'a@x.test', roleCode: null, department: null, siteCode: null },
    })] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: self }).selfBenefit).toBe(true);
    const unreadable = config({ accessRules: [{ code: 'manual:x' }] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: unreadable }).classification).toBe('unclassifiable');
  });
  it('department managers wait when named or swapped, land when cleared, held or absent', () => {
    const dept = (managerEmail?: string | null) => ({
      departments: [{ siteCode: 'BNF', nameEn: 'Production', ...(managerEmail === undefined ? {} : { managerEmail }) }],
    });
    const named = config(dept('b@x.test'));
    // Naming a manager hands them the department's stages and reach.
    const added = classifyPrivilegeChange({ ...base, before: config(dept(null)), after: named });
    expect(added.decision).toBe('pending');
    expect(added.reasons).toContain('config-import:department-manager-added');
    // A department the target does not have yet gains a manager the same way.
    expect(classifyPrivilegeChange({ ...base, before: config(), after: named }).decision).toBe('pending');
    // The same manager again, an older file without the field, and a file
    // without departments all leave the assignment standing.
    expect(classifyPrivilegeChange({ ...base, before: named, after: named }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ ...base, before: named, after: config(dept()) }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ ...base, before: named, after: config() }).decision).toBe('immediate');
    // Swapping managers is neither provably wider nor narrower; clearing restricts.
    const swapped = classifyPrivilegeChange({ ...base, before: named, after: config(dept('c@x.test')) });
    expect(swapped.classification).toBe('unclassifiable');
    expect(swapped.reasons).toContain('config-import:department-manager-changed');
    const cleared = classifyPrivilegeChange({ ...base, before: named, after: config(dept(null)) });
    expect(cleared.decision).toBe('immediate');
    expect(cleared.reasons).toContain('config-import:department-manager-removed');
    // The maker naming themselves manager is self-benefit; a shape that
    // cannot be read waits rather than waving through.
    const self = classifyPrivilegeChange({ ...base, before: config(dept(null)), after: config(dept('a@x.test')) });
    expect(self.selfBenefit).toBe(true);
    const unreadable = config({ departments: [{ siteCode: 'BNF', nameEn: 'Production', managerEmail: 7 }] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: unreadable }).classification).toBe('unclassifiable');
  });
});

describe('base hash', () => {
  it('is stable across field order and changes with content', () => {
    expect(hashSnapshot({ a: 1, b: { c: [1, 2] } })).toBe(hashSnapshot({ b: { c: [1, 2] }, a: 1 }));
    expect(hashSnapshot({ a: 1 })).not.toBe(hashSnapshot({ a: 2 }));
    expect(hashSnapshot(null)).toHaveLength(64);
  });
});
