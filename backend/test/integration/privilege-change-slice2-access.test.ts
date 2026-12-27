import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
let cfo = '';
let gm = '';
let finance = '';
let employee = '';

beforeAll(async () => {
  h = await startHarness();
  cfo = await h.login('cfo');
  gm = await h.login('gm');
  finance = await h.login('finance');
  employee = await h.login('employee');
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const approve = (token: string, id: string) => h.call('POST', `/privilege-changes/${id}/approve`, { token, body: {} });
const getChange = (token: string, id: string) => h.call('GET', `/privilege-changes/${id}`, { token });
const accessOf = async (userId: string) => {
  const items = (await h.call('GET', '/access/users', { token: cfo })).body.items as Record<string, unknown>[];
  return items.find((u) => u.id === userId)!;
};
const paperOf = async (userId: string) =>
  (await h.call('GET', `/access/users/${userId}/paper-permissions`, { token: cfo })).body.grants as Record<string, unknown>[];

describe('maker-checker on account access', () => {
  it('granting a factory waits; removing access lands at once; beneficiary is barred', async () => {
    const before = await accessOf(h.ids.employee!);
    const grant = await h.call('PUT', `/access/users/${h.ids.employee}`, {
      token: finance,
      body: { typeCodes: before.typeCodes, siteIds: [h.sites.F1, h.sites.F2] },
    });
    expect(grant.status).toBe(202);
    expect((await accessOf(h.ids.employee!)).siteIds).toEqual(before.siteIds);
    expect((await approve(finance, grant.body.privilegeChangeRequestId)).status).toBe(403);
    expect((await approve(employee, grant.body.privilegeChangeRequestId)).status).toBe(403);
    expect((await approve(cfo, grant.body.privilegeChangeRequestId)).status).toBe(200);
    expect((await accessOf(h.ids.employee!)).siteIds as string[]).toHaveLength(2);

    const remove = await h.call('PUT', `/access/users/${h.ids.employee}`, {
      token: finance, body: { typeCodes: before.typeCodes, siteIds: [h.sites.F1] },
    });
    expect(remove.status).toBe(204);
    expect((await accessOf(h.ids.employee!)).siteIds).toEqual([h.sites.F1]);
  });

  it('role assignment waits and conflicts when the base moved', async () => {
    const grant = await h.call('PUT', `/users/${h.ids.employee}/roles`, {
      token: cfo, body: { roleCodes: ['standard_user', 'accountant'] },
    });
    expect(grant.status).toBe(202);
    expect((await accessOf(h.ids.employee!)).roleCodes).toEqual(['standard_user']);
    // Finance holds admin.access but a role change is checked by a top approver.
    expect((await approve(finance, grant.body.privilegeChangeRequestId)).status).toBe(403);
    // A restrictive site removal moves the base.
    const shrink = await h.call('PUT', `/users/${h.ids.employee}/sites`, { token: cfo, body: { siteIds: [] } });
    expect(shrink.status).toBe(204);
    expect((await approve(gm, grant.body.privilegeChangeRequestId)).status).toBe(409);
    expect((await getChange(gm, grant.body.privilegeChangeRequestId)).body.status).toBe('conflict');
    expect((await accessOf(h.ids.employee!)).roleCodes).toEqual(['standard_user']);
    // Restore the factory through the checker so later suites in this file see a sane account.
    const restore = await h.call('PUT', `/users/${h.ids.employee}/sites`, { token: cfo, body: { siteIds: [h.sites.F1] } });
    expect(restore.status).toBe(202);
    expect((await approve(gm, restore.body.privilegeChangeRequestId)).status).toBe(200);
  });

  it('a created account waits bare and disabled until a checker approves its grant', async () => {
    const created = await h.call('POST', '/users', {
      token: cfo,
      body: { email: 'pending.hire@flow.test', fullName: 'Pending Hire', password: 'Passw0rd!x', roleCodes: ['standard_user', 'accountant'], siteIds: [h.sites.F1] },
    });
    expect(created.status).toBe(202);
    const row = await h.pool.query('SELECT status FROM users WHERE id = $1', [created.body.id]);
    expect(row.rows[0].status).toBe('disabled');
    expect((await h.pool.query('SELECT 1 FROM user_roles WHERE user_id = $1', [created.body.id])).rows).toEqual([]);
    expect((await approve(cfo, created.body.privilegeChangeRequestId)).status).toBe(403);
    expect((await approve(gm, created.body.privilegeChangeRequestId)).status).toBe(200);
    const after = await h.pool.query('SELECT status FROM users WHERE id = $1', [created.body.id]);
    expect(after.rows[0].status).toBe('active');
    expect(((await accessOf(created.body.id)).roleCodes as string[]).sort()).toEqual(['accountant', 'standard_user']);
  });

  it('suspending is immediate, reactivating waits', async () => {
    const off = await h.call('PATCH', `/access/users/${h.ids.employee2}/status`, { token: cfo, body: { status: 'disabled' } });
    expect(off.status).toBe(204);
    const on = await h.call('PATCH', `/access/users/${h.ids.employee2}/status`, { token: cfo, body: { status: 'active' } });
    expect(on.status).toBe(202);
    const row = await h.pool.query('SELECT status FROM users WHERE id = $1', [h.ids.employee2]);
    expect(row.rows[0].status).toBe('disabled');
    expect((await approve(gm, on.body.privilegeChangeRequestId)).status).toBe(200);
    const after = await h.pool.query('SELECT status FROM users WHERE id = $1', [h.ids.employee2]);
    expect(after.rows[0].status).toBe('active');
  });
});

describe('maker-checker on paper permissions', () => {
  it('adding a right waits, removing rights lands at once, base movement conflicts', async () => {
    const before = await paperOf(h.ids.employee!);
    const grants = before.map((g) => ({ permission: g.permission, siteId: g.siteId, counterpartSiteId: g.counterpartSiteId }));
    const added = [...grants, { permission: 'papers.send', siteId: h.sites.F1, counterpartSiteId: h.sites.F2 }];
    const grant = await h.call('PUT', `/access/users/${h.ids.employee}/paper-permissions`, {
      token: finance, body: { grants: added },
    });
    expect(grant.status).toBe(202);
    expect(grant.body.grants).toHaveLength(before.length);
    expect(await paperOf(h.ids.employee!)).toHaveLength(before.length);
    expect((await approve(finance, grant.body.privilegeChangeRequestId)).status).toBe(403);
    expect((await approve(employee, grant.body.privilegeChangeRequestId)).status).toBe(403);
    expect((await approve(cfo, grant.body.privilegeChangeRequestId)).status).toBe(200);
    expect(await paperOf(h.ids.employee!)).toHaveLength(before.length + 1);

    // Propose another right, then remove rights restrictively: approval conflicts.
    const current = (await paperOf(h.ids.employee!)).map((g) => ({
      permission: g.permission, siteId: g.siteId, counterpartSiteId: g.counterpartSiteId,
    }));
    const more = await h.call('PUT', `/access/users/${h.ids.employee}/paper-permissions`, {
      token: cfo, body: { grants: [...current, { permission: 'papers.receive', siteId: h.sites.F2, counterpartSiteId: null }] },
    });
    expect(more.status).toBe(202);
    const strip = await h.call('PUT', `/access/users/${h.ids.employee}/paper-permissions`, {
      token: gm, body: { grants: [] },
    });
    expect(strip.status).toBe(200);
    expect(await paperOf(h.ids.employee!)).toEqual([]);
    expect((await approve(gm, more.body.privilegeChangeRequestId)).status).toBe(409);
    expect((await getChange(gm, more.body.privilegeChangeRequestId)).body.status).toBe('conflict');
  });
});
