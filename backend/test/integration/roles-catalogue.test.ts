import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * Roles are catalogue data (migration 091): the sixteen system roles arrive seeded with the
 * flags the code used to hardcode, and a role created through the API is assignable, offered
 * in /me, enforced through its capability bundle and audit-logged — with no code change.
 */

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'employee', 'employee2']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const roleBody = (over: Record<string, unknown> = {}) => ({
  code: 'quality_inspector',
  nameEn: 'Quality Inspector',
  nameAr: 'مفتش جودة',
  allSites: false,
  siteWideView: true,
  topApprover: false,
  adminGrantOnly: false,
  signupOffered: false,
  claimScope: 'none',
  capabilities: ['archive.view'],
  ...over,
});

// Maker-checker: an expanding role change waits (202); the GM checks the CFO's.
const approvePending = async (r: { status: number; body: { privilegeChangeRequestId?: string } }) => {
  if (r.status !== 202) return r;
  return h.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} });
};
const roleOf = async (code: string) =>
  ((await h.call('GET', '/roles', { token: tokens.cfo! })).body.items as Record<string, unknown>[]).find((r) => r.code === code)!;

describe('role catalogue', () => {
  it('seeds the sixteen system roles with the flags the code used to hardcode', async () => {
    const res = await h.call('GET', '/roles', { token: tokens.cfo! });
    expect(res.status).toBe(200);
    const items = res.body.items as Record<string, unknown>[];
    const system = items.filter((r) => r.isSystem);
    expect(system).toHaveLength(16);
    const byCode = new Map(items.map((r) => [r.code as string, r]));
    // ALL_SITE_ROLES / TOP_APPROVER_ROLES / SITE_WIDE_VIEW_ROLES, as data.
    expect(items.filter((r) => r.allSites).map((r) => r.code).sort()).toEqual(['administrator', 'cfo', 'gm']);
    expect(items.filter((r) => r.topApprover).map((r) => r.code).sort()).toEqual(['cfo', 'gm']);
    expect(byCode.get('accountant')!.siteWideView).toBe(true);
    expect(byCode.get('factory_manager')!.siteWideView).toBe(true);
    expect(byCode.get('standard_user')!.siteWideView).toBe(false);
    expect(byCode.get('system_admin')!.siteWideView).toBe(false);
    expect(byCode.get('administrator')!.adminGrantOnly).toBe(true);
    expect(byCode.get('factory_manager')!.claimScope).toBe('factory');
    expect(byCode.get('dept_manager')!.claimScope).toBe('department');
    expect(byCode.get('standard_user')!.isDefault).toBe(true);
    // Bilingual names and the default bundle come from the table.
    expect(byCode.get('accounts_manager')!.nameEn).toBeTruthy();
    expect(byCode.get('accounts_manager')!.nameAr).toBeTruthy();
    expect(byCode.get('cfo')!.capabilities).toContain('admin.userRoles');
    expect(byCode.get('treasury_officer')!.capabilities).toContain('documents.pay');
  });

  it('refuses role management without admin.userRoles', async () => {
    expect((await h.call('GET', '/roles', { token: tokens.employee! })).status).toBe(403);
    expect((await h.call('POST', '/roles', { token: tokens.employee!, body: roleBody() })).status).toBe(403);
  });

  it('creates a role that is assignable, offered in /me, enforced and audit-logged', async () => {
    const proposed = await h.call('POST', '/roles', { token: tokens.cfo!, body: roleBody() });
    expect(proposed.status).toBe(202);
    expect((await approvePending(proposed)).status).toBe(200);
    const created = await roleOf('quality_inspector');
    expect(created.code).toBe('quality_inspector');
    expect(created.capabilities).toEqual(['archive.view']);

    // Duplicate code and unknown capability are refused.
    expect((await h.call('POST', '/roles', { token: tokens.cfo!, body: roleBody() })).status).toBe(409);
    expect((await h.call('POST', '/roles', { token: tokens.cfo!, body: roleBody({ code: 'other_role', capabilities: ['nope.nope'] }) })).status).toBe(422);

    // The bundle is enforced as generated rules, in the same transaction.
    const rules = await h.pool.query(
      `SELECT action FROM access_rules WHERE origin = 'generated' AND subject_kind = 'role' AND subject_role_code = 'quality_inspector'`,
    );
    expect(rules.rows.map((r: { action: string }) => r.action)).toEqual(['archive.view']);

    // Assignable through the ordinary role-assignment path, and visible in the holder's /me.
    const assign = await h.call('PUT', `/users/${h.ids.employee}/roles`, {
      token: tokens.cfo!,
      body: { roleCodes: ['standard_user', 'quality_inspector'] },
    });
    expect(assign.status).toBe(202);
    expect((await approvePending(assign)).status).toBe(200);
    const me = await h.call('GET', '/me', { token: tokens.employee! });
    expect(me.body.roles).toContain('quality_inspector');
    expect(me.body.catalog.roles).toContain('quality_inspector');
    expect(me.body.catalog.roleDetails.find((r: { code: string }) => r.code === 'quality_inspector').nameAr).toBe('مفتش جودة');
    expect(me.body.effective['archive.view']).toBe(true);

    // The creation is in the audit log with its bundle.
    const audit = await h.pool.query(
      `SELECT after FROM audit_log WHERE entity = 'role' AND action = 'create' ORDER BY seq DESC LIMIT 1`,
    );
    expect(audit.rows[0].after.code).toBe('quality_inspector');
    expect(audit.rows[0].after.capabilities).toEqual(['archive.view']);
  });

  it('edits flags and bundle, and deactivation stops the role counting for its holder', async () => {
    const { code: _code, ...rest } = roleBody({ capabilities: ['archive.view', 'tracking.view'] });
    const proposed = await h.call('PUT', '/roles/quality_inspector', { token: tokens.cfo!, body: { ...rest, active: true } });
    expect(proposed.status).toBe(202);
    expect((await approvePending(proposed)).status).toBe(200);
    expect(((await roleOf('quality_inspector')).capabilities as string[]).sort()).toEqual(['archive.view', 'tracking.view']);
    let me = await h.call('GET', '/me', { token: tokens.employee! });
    expect(me.body.effective['tracking.view']).toBe(true);

    const off = await h.call('PUT', '/roles/quality_inspector', { token: tokens.cfo!, body: { ...rest, active: false } });
    expect(off.status).toBe(200);
    me = await h.call('GET', '/me', { token: tokens.employee! });
    expect(me.body.roles).not.toContain('quality_inspector');
    expect(me.body.catalog.roles).not.toContain('quality_inspector');
    expect(me.body.effective['archive.view']).toBe(false);
  });

  it('a lower admin cannot raise a role to top approver, and system roles cannot be deactivated', async () => {
    // The CFO holds admin.userRoles but not users.delete.
    const raised = await h.call('POST', '/roles', { token: tokens.cfo!, body: roleBody({ code: 'shadow_top', topApprover: true }) });
    expect(raised.status).toBe(403);

    const list = await h.call('GET', '/roles', { token: tokens.cfo! });
    const cfo = (list.body.items as Record<string, unknown>[]).find((r) => r.code === 'cfo')!;
    const { id: _id, code: _c, isSystem: _s, isDefault: _d, sortOrder: _o, holderCount: _h, ...editable } = cfo;
    const off = await h.call('PUT', '/roles/cfo', { token: tokens.cfo!, body: { ...editable, active: false } });
    expect(off.status).toBe(422);
  });
});
