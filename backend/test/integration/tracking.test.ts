import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'employee', 'employee2', 'factorymanager2', 'accountant']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => {
  await h?.stop();
});

async function submitted(): Promise<string> {
  const c = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Tracked paper', amount: '10.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'transfer', purpose: 'Track' } },
  });
  await h.call('POST', `/documents/${c.body.id}/submit`, { token: tokens.employee!, body: { version: c.body.version } });
  return c.body.id as string;
}

describe('paper tracking is permission gated', () => {
  it('is refused and invisible without tracking.view, and works once granted', async () => {
    const id = await submitted();

    // a normal user: API refuses, document detail carries no "where" block
    expect((await h.call('GET', '/tracking/stuck?hours=0', { token: tokens.employee! })).status).toBe(403);
    expect((await h.call('GET', '/tracking/workload', { token: tokens.employee! })).status).toBe(403);
    const own = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(own.body.where).toBeNull();

    expect((await h.call('GET', `/tracking/documents/${id}/trail`, { token: tokens.employee! })).status).toBe(403);

    // the CFO holds it by default
    const stuck = await h.call('GET', '/tracking/stuck?hours=0', { token: tokens.cfo! });
    expect(stuck.status).toBe(200);
    expect((stuck.body.items as { id: string }[]).some((i) => i.id === id)).toBe(true);
    const longer = await h.call('GET', '/tracking/stuck?hours=500', { token: tokens.cfo! });
    expect((longer.body.items as { id: string }[]).some((i) => i.id === id)).toBe(false);
    const load = await h.call('GET', '/tracking/workload', { token: tokens.cfo! });
    expect(load.status).toBe(200);
    expect((load.body.holders as { count: number }[]).length).toBeGreaterThan(0);
    const seen = await h.call('GET', `/documents/${id}`, { token: tokens.cfo! });
    expect(seen.body.where.step).toBe(1);
    expect(seen.body.where.holders.length).toBeGreaterThan(0);

    const trail = await h.call('GET', `/tracking/documents/${id}/trail`, { token: tokens.cfo! });
    expect(trail.status).toBe(200);
    expect((trail.body.events as { kind: string }[]).map((e) => e.kind)).toContain('arrived');

    // granting the capability from the access screen opens it; denying closes it again
    const grant = await h.call('PUT', `/access/users/${h.ids.employee2}/capabilities`, { token: tokens.cfo!, body: { overrides: [{ key: 'tracking.view', effect: 'allow' }] } });
    expect(grant.status).toBe(204);
    expect((await h.call('GET', '/tracking/stuck?hours=0', { token: tokens.employee2! })).status).toBe(200);
    await h.call('PUT', `/access/users/${h.ids.employee2}/capabilities`, { token: tokens.cfo!, body: { overrides: [] } });
    expect((await h.call('GET', '/tracking/stuck?hours=0', { token: tokens.employee2! })).status).toBe(403);
  });

  it('after a grant only covers the factories the person can see', async () => {
    const id = await submitted(); // an F1 document
    expect((await h.call('GET', `/tracking/documents/${id}/trail`, { token: tokens.cfo! })).status).toBe(200);
    const grant = await h.call('PUT', `/access/users/${h.ids.factorymanager2}/capabilities`, { token: tokens.cfo!, body: { overrides: [{ key: 'tracking.view', effect: 'allow' }] } });
    expect(grant.status).toBe(204);
    const stuck = await h.call('GET', '/tracking/stuck?hours=0', { token: tokens.factorymanager2! });
    expect(stuck.status).toBe(200);
    expect((stuck.body.items as { siteId: string }[]).every((i) => i.siteId !== h.sites.F1)).toBe(true);
    expect((stuck.body.items as { id: string }[]).some((i) => i.id === id)).toBe(false);
    expect((await h.call('GET', `/tracking/documents/${id}/trail`, { token: tokens.factorymanager2! })).status).toBe(404);
    const load = await h.call('GET', '/tracking/workload', { token: tokens.factorymanager2! });
    expect(load.status).toBe(200);
    // no F1 paper is counted: every oldest-document pointer is outside F1
    const f1Ids = new Set(((await h.call('GET', '/tracking/stuck?hours=0', { token: tokens.cfo! })).body.items as { id: string; siteId: string }[]).filter((i) => i.siteId === h.sites.F1).map((i) => i.id));
    expect((load.body.holders as { oldestDocumentId: string }[]).some((l) => f1Ids.has(l.oldestDocumentId))).toBe(false);
    await h.call('PUT', `/access/users/${h.ids.factorymanager2}/capabilities`, { token: tokens.cfo!, body: { overrides: [] } });
  });

  it('records the paper original only with tracking.paper, and shows it only with tracking.view', async () => {
    const id = await submitted();
    const put = (token: string, body: unknown) => h.call('PUT', `/tracking/documents/${id}/paper`, { token, body });
    // a normal user cannot read or write it
    expect((await h.call('GET', `/tracking/documents/${id}/paper`, { token: tokens.employee! })).status).toBe(403);
    expect((await put(tokens.employee!, { holder: 'X' })).status).toBe(403);
    // viewing is not enough to write: grant tracking.view only
    await h.call('PUT', `/access/users/${h.ids.accountant}/capabilities`, { token: tokens.cfo!, body: { overrides: [{ key: 'tracking.view', effect: 'allow' }] } });
    expect((await h.call('GET', `/tracking/documents/${id}/paper`, { token: tokens.accountant! })).status).toBe(200);
    expect((await put(tokens.accountant!, { holder: 'X' })).status).toBe(403);
    // the CFO holds both by default
    expect((await put(tokens.cfo!, {})).status).toBe(422);
    const ok = await put(tokens.cfo!, { holder: 'Mona, accounts', location: 'Cabinet 4, shelf 2' });
    expect(ok.status).toBe(200);
    expect(ok.body.holder).toBe('Mona, accounts');
    const read = await h.call('GET', `/tracking/documents/${id}/paper`, { token: tokens.accountant! });
    expect(read.body.location).toBe('Cabinet 4, shelf 2');
    // a grant of tracking.paper alone lets them write
    await h.call('PUT', `/access/users/${h.ids.accountant}/capabilities`, { token: tokens.cfo!, body: { overrides: [{ key: 'tracking.view', effect: 'allow' }, { key: 'tracking.paper', effect: 'allow' }] } });
    expect((await put(tokens.accountant!, { holder: null, location: 'Vault 2' })).status).toBe(200);
    await h.call('PUT', `/access/users/${h.ids.accountant}/capabilities`, { token: tokens.cfo!, body: { overrides: [] } });
    expect((await put(tokens.accountant!, { location: 'Nope' })).status).toBe(403);
    const audit = await h.pool.query(`SELECT count(*)::int AS n FROM audit_log WHERE entity_id = $1 AND action = 'paper'`, [id]);
    expect(audit.rows[0].n).toBe(2);
  });
});
