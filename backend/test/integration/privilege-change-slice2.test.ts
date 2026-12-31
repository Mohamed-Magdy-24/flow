import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
let cfo = '';
let gm = '';
let employee = '';

beforeAll(async () => {
  h = await startHarness();
  cfo = await h.login('cfo');
  gm = await h.login('gm');
  employee = await h.login('employee');
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const approve = (token: string, id: string) => h.call('POST', `/privilege-changes/${id}/approve`, { token, body: {} });
const getChange = (token: string, id: string) => h.call('GET', `/privilege-changes/${id}`, { token });
const roleBody = (over: Record<string, unknown> = {}) => ({
  code: 'quality_inspector', nameEn: 'Quality Inspector', nameAr: 'مفتش جودة',
  allSites: false, siteWideView: false, topApprover: false, adminGrantOnly: false,
  signupOffered: false, claimScope: 'none', capabilities: ['archive.view'], ...over,
});
const updateBody = (over: Record<string, unknown> = {}) => { const { code: _code, ...rest } = roleBody(over); return { ...rest, active: true }; };
const roles = async () => (await h.call('GET', '/roles', { token: cfo })).body.items as Record<string, unknown>[];
const overridesOf = async (userId: string) =>
  (await h.call('GET', `/access/users/${userId}/capabilities`, { token: cfo })).body.overrides as Record<string, unknown>[];
describe('maker-checker on role bundle', () => {
  it('creating a role with a bundle waits; empty shell and restrictive edits land at once', async () => {
    const created = await h.call('POST', '/roles', { token: cfo, body: roleBody() });
    expect(created.status).toBe(202);
    expect(created.body.classification).toBe('expansion');
    expect((await roles()).some((r) => r.code === 'quality_inspector')).toBe(false);
    expect((await approve(cfo, created.body.privilegeChangeRequestId)).status).toBe(403);
    expect((await approve(employee, created.body.privilegeChangeRequestId)).status).toBe(403);
    const approved = await approve(gm, created.body.privilegeChangeRequestId);
    expect(approved.status).toBe(200);
    expect((await roles()).find((r) => r.code === 'quality_inspector')!.capabilities).toEqual(['archive.view']);

    const shell = await h.call('POST', '/roles', { token: cfo, body: roleBody({ code: 'empty_shell', capabilities: [] }) });
    expect(shell.status).toBe(201);

    // Adding a capability to the bundle waits; removing it is restrictive and immediate.
    const widen = await h.call('PUT', '/roles/quality_inspector', {
      token: cfo, body: updateBody({ capabilities: ['archive.view', 'reports.dashboards'] }),
    });
    expect(widen.status).toBe(202);
    expect((await roles()).find((r) => r.code === 'quality_inspector')!.capabilities).toEqual(['archive.view']);
    // A restrictive rename lands at once and moves the proposal base: approval conflicts.
    const rename = await h.call('PUT', '/roles/quality_inspector', {
      token: gm, body: updateBody({ nameEn: 'Quality Inspector II' }),
    });
    expect(rename.status).toBe(200);
    expect((await approve(gm, widen.body.privilegeChangeRequestId)).status).toBe(409);
    expect((await getChange(gm, widen.body.privilegeChangeRequestId)).body.status).toBe('conflict');
    expect((await roles()).find((r) => r.code === 'quality_inspector')!.capabilities).toEqual(['archive.view']);
  });

  it('a holder of the role cannot check its widening', async () => {
    // The administrator tier already carries every capability, so a widening has to be proven on a
    // role whose holder is an ordinary account: standard_user, held by the employee.
    const held = (await roles()).find((r) => r.code === 'standard_user')!;
    const before = held.capabilities as string[];
    expect(before).not.toContain('users.delete');
    const widen = await h.call('PUT', '/roles/standard_user', {
      token: gm,
      body: {
        nameEn: held.nameEn, nameAr: held.nameAr, allSites: held.allSites, siteWideView: held.siteWideView,
        topApprover: held.topApprover, adminGrantOnly: held.adminGrantOnly, signupOffered: false, claimScope: held.claimScope,
        capabilities: [...before, 'users.delete'],
        active: true,
      },
    });
    expect(widen.status).toBe(202);
    // The employee holds the role that gains, so the employee is barred; GM made it. Cancel instead.
    expect((await approve(employee, widen.body.privilegeChangeRequestId)).status).toBe(403);
    const cancelled = await h.call('POST', `/privilege-changes/${widen.body.privilegeChangeRequestId}/cancel`, { token: gm, body: {} });
    expect(cancelled.body.status).toBe('cancelled');
    expect((await roles()).find((r) => r.code === 'standard_user')!.capabilities).toEqual(before);
  });
});

describe('maker-checker on capability overrides and read-only', () => {
  it('a new allow waits, a new deny lands at once, lifting the deny waits', async () => {
    const grant = await h.call('PUT', `/access/users/${h.ids.employee}/capabilities`, {
      token: cfo, body: { overrides: [{ key: 'reports.dashboards', effect: 'allow' }] },
    });
    expect(grant.status).toBe(202);
    expect(await overridesOf(h.ids.employee!)).toEqual([]);
    expect((await approve(cfo, grant.body.privilegeChangeRequestId)).status).toBe(403);
    expect((await approve(employee, grant.body.privilegeChangeRequestId)).status).toBe(403);
    expect((await approve(gm, grant.body.privilegeChangeRequestId)).status).toBe(200);
    expect(await overridesOf(h.ids.employee!)).toHaveLength(1);

    const deny = await h.call('PUT', `/access/users/${h.ids.employee}/capabilities`, {
      token: cfo,
      body: { overrides: [{ key: 'reports.dashboards', effect: 'allow' }, { key: 'documents.pay', effect: 'deny' }] },
    });
    expect(deny.status).toBe(204);
    expect(await overridesOf(h.ids.employee!)).toHaveLength(2);

    // Removing the deny is an expansion: pending, and a rival proposal is refused.
    const lift = await h.call('PUT', `/access/users/${h.ids.employee}/capabilities`, {
      token: cfo, body: { overrides: [{ key: 'reports.dashboards', effect: 'allow' }] },
    });
    expect(lift.status).toBe(202);
    const rival = await h.call('PUT', `/access/users/${h.ids.employee}/capabilities`, {
      token: gm, body: { overrides: [] },
    });
    expect(rival.status).toBe(409);
    // A restrictive edit moves the base, so approval conflicts and nothing lifts.
    const restrict = await h.call('PUT', `/access/users/${h.ids.employee}/capabilities`, {
      token: gm,
      body: { overrides: [{ key: 'reports.dashboards', effect: 'deny' }, { key: 'documents.pay', effect: 'deny' }] },
    });
    expect(restrict.status).toBe(204);
    expect((await approve(gm, lift.body.privilegeChangeRequestId)).status).toBe(409);
    expect((await getChange(gm, lift.body.privilegeChangeRequestId)).body.status).toBe('conflict');
  });

  it('read-only on is immediate, off waits for a checker', async () => {
    const on = await h.call('PUT', `/access/users/${h.ids.employee2}/read-only`, { token: cfo, body: { readOnly: true } });
    expect(on.status).toBe(204);
    expect((await overridesOf(h.ids.employee2!)).length).toBeGreaterThan(0);
    const off = await h.call('PUT', `/access/users/${h.ids.employee2}/read-only`, { token: cfo, body: { readOnly: false } });
    expect(off.status).toBe(202);
    expect((await overridesOf(h.ids.employee2!)).length).toBeGreaterThan(0);
    expect((await approve(gm, off.body.privilegeChangeRequestId)).status).toBe(200);
    expect(await overridesOf(h.ids.employee2!)).toEqual([]);
  });
});

