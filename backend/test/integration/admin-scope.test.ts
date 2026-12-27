import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/** An admin capability granted to a one-factory account never reaches another factory's people. */
let h: Harness;
const tok: Record<string, string> = {};
const win = () => ({ startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + 86400000).toISOString() });

beforeAll(async () => {
  h = await startHarness();
  for (const k of ['cfo', 'gm', 'factorymanager', 'employee2']) tok[k] = await h.login(k);
  const g = await h.call('PUT', `/access/users/${h.ids.factorymanager}/capabilities`, {
    token: tok.cfo!,
    body: { overrides: ['admin.access', 'admin.delegations', 'admin.userRoles'].map((key) => ({ key, effect: 'allow' })) },
  });
  expect(g.status).toBe(202);
  expect((await h.call('POST', `/privilege-changes/${g.body.privilegeChangeRequestId}/approve`, { token: tok.gm!, body: {} })).status).toBe(200);
}, 180_000);
afterAll(async () => { await h?.stop(); });

describe('narrow admin holder', () => {
  it('lists only people of its own factory', async () => {
    const a = await h.call('GET', '/access/users', { token: tok.factorymanager! });
    expect(a.status).toBe(200);
    const ids = (a.body as { items: { id: string }[] }).items.map((x) => x.id);
    expect(ids).toContain(h.ids.employee);
    expect(ids).not.toContain(h.ids.employee2);
    const u = await h.call('GET', '/users', { token: tok.factorymanager! });
    const uids = (u.body as { items: { id: string }[] }).items.map((x) => x.id);
    expect(uids).toContain(h.ids.employee);
    expect(uids).not.toContain(h.ids.employee2);
  });
  it('cannot change or read another factory person', async () => {
    expect((await h.call('PUT', `/access/users/${h.ids.employee2}`, { token: tok.factorymanager!, body: { typeCodes: ['PR'], siteIds: [h.sites.F2] } })).status).toBe(404);
    expect((await h.call('GET', `/access/users/${h.ids.employee2}/capabilities`, { token: tok.factorymanager! })).status).toBe(404);
    expect((await h.call('PUT', `/access/users/${h.ids.employee2}/capabilities`, { token: tok.factorymanager!, body: { overrides: [] } })).status).toBe(404);
    expect((await h.call('PUT', `/users/${h.ids.employee2}/roles`, { token: tok.factorymanager!, body: { roleCodes: ['standard_user'] } })).status).toBe(404);
  });
  it('cannot hand out another factory', async () => {
    const r = await h.call('PUT', `/access/users/${h.ids.employee}`, { token: tok.factorymanager!, body: { typeCodes: ['PR'], siteIds: [h.sites.F1, h.sites.F2] } });
    expect(r.status).toBe(403);
  });
  it('sees only delegations of its factory and cannot create across', async () => {
    const f2 = await h.call('POST', '/delegations', { token: tok.cfo!, body: { delegatorId: h.ids.deptmanager2, delegateId: h.ids.factorymanager2 ?? h.ids.employee2, ...win() } });
    expect(f2.status).toBe(201);
    const f2id = (f2.body as { id: string }).id;
    const list = await h.call('GET', '/delegations', { token: tok.factorymanager! });
    expect((list.body as { items: { id: string }[] }).items.map((x) => x.id)).not.toContain(f2id);
    expect((await h.call('DELETE', `/delegations/${f2id}`, { token: tok.factorymanager! })).status).toBe(404);
    const mk = await h.call('POST', '/delegations', { token: tok.factorymanager!, body: { delegatorId: h.ids.deptmanager2, delegateId: h.ids.employee2, ...win() } });
    expect(mk.status).toBe(404);
  });
});
