import { describe, expect, it } from 'vitest';
import { CAPABILITIES, can, defaultRolesOf } from '../../src/domain/capabilities.js';
import { ACTION_ROLES } from '../../src/domain/permissions.js';
import { ALL_ROLES, ROLE } from '../../src/domain/roles.js';
import type { Principal } from '../../src/domain/authorization.js';
import { personRule, rulesForRoles } from './support/rules.js';

const who = (...roles: string[]): Principal => ({ id: 'u', roles: roles as never, siteIds: [], departmentId: null, managedDepartmentIds: [], rules: rulesForRoles(roles) });

describe('capability catalog', () => {
  it('has unique keys and only known roles', () => {
    const keys = CAPABILITIES.map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const c of CAPABILITIES) for (const r of c.roles) expect(ALL_ROLES).toContain(r);
  });

  it('matches the role map the UI reads, so server and UI cannot drift', () => {
    const pairs: [string, readonly string[]][] = [
      ['documents.pay', ACTION_ROLES.pay],
      ['documents.purchase', ACTION_ROLES.purchase],
      ['documents.cancel', ACTION_ROLES.cancel],
      ['reports.dashboards', ACTION_ROLES.dashboards],
      ['admin.access', ACTION_ROLES.manageAccess],
      ['admin.userRoles', ACTION_ROLES.manageUserRoles],
      ['admin.factories', ACTION_ROLES.manageSites],
      ['admin.documentTypes', ACTION_ROLES.manageDocuments],
      ['admin.delegations', ACTION_ROLES.manageDelegations],
      ['admin.audit', ACTION_ROLES.viewAudit],
    ];
    for (const [key, roles] of pairs) expect([...defaultRolesOf(key as never)].sort()).toEqual([...roles].sort());
  });

  it('can() follows position roles', () => {
    expect(can(who(ROLE.CFO), 'admin.factories')).toBe(true);
    expect(can(who(ROLE.GM), 'admin.factories')).toBe(false);
    expect(can(who(ROLE.GM), 'admin.userRoles')).toBe(true);
    expect(can(who(ROLE.STANDARD_USER), 'admin.audit')).toBe(false);
  });

  it('a factory-scoped rule wins over the global one in that factory only', () => {
    const p: Principal = {
      ...who(ROLE.STANDARD_USER),
      rules: [
        personRule('u', { action: 'files.download', effect: 'allow' }),
        personRule('u', { action: 'files.download', effect: 'deny', kind: 'factory', siteId: 'site-1' }),
      ],
    };
    expect(can(p, 'files.download', 'site-1')).toBe(false);
    expect(can(p, 'files.download', 'site-2')).toBe(true);
    expect(can(p, 'files.download')).toBe(true);
  });

  it('a factory-scoped allow grants what the roles do not, without leaking to other factories', () => {
    const p: Principal = {
      ...who(ROLE.STANDARD_USER),
      rules: [personRule('u', { action: 'reports.dashboards', kind: 'factory', siteId: 'site-1' })],
    };
    expect(can(p, 'reports.dashboards', 'site-1')).toBe(true);
    expect(can(p, 'reports.dashboards', 'site-2')).toBe(false);
    expect(can(p, 'reports.dashboards')).toBe(false);
  });
});
