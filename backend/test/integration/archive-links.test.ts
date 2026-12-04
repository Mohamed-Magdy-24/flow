import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'accountsadmin', 'accountant', 'factorymanager2', 'cfo']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function liveDoc(): Promise<{ id: string; number: string }> {
  const c = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Link target', amount: '90.00', currency: 'EGP', payload: { payee: 'Delta', paymentMethod: 'transfer', purpose: 'Link' } },
  });
  await h.call('POST', `/documents/${c.body.id}/submit`, { token: tokens.employee!, body: { version: c.body.version } });
  const d = await h.call('GET', `/documents/${c.body.id}`, { token: tokens.employee! });
  return { id: c.body.id as string, number: d.body.number as string };
}

describe('archive records linked to live documents', () => {
  it('links, lists both ways, refuses duplicates, unknown numbers and users without upload access, and unlinks', async () => {
    const doc = await liveDoc();
    expect(doc.number).toBeTruthy();
    const item = await h.call('POST', '/archive/items', { token: tokens.accountsadmin!, body: { siteId: h.sites.F1, typeCode: 'CDV', title: 'Old payment 2020', referenceNo: 'OLD-9', docDate: '2020-05-01' } });
    expect(item.status).toBe(201);

    const link = await h.call('POST', `/archive/items/${item.body.id}/links`, { token: tokens.accountsadmin!, body: { documentNumber: doc.number } });
    expect(link.status).toBe(201);
    expect(link.body.links[0].number).toBe(doc.number);

    const dup = await h.call('POST', `/archive/items/${item.body.id}/links`, { token: tokens.accountsadmin!, body: { documentNumber: doc.number } });
    expect(dup.status).toBe(409);
    const unknown = await h.call('POST', `/archive/items/${item.body.id}/links`, { token: tokens.accountsadmin!, body: { documentNumber: 'NOPE-1' } });
    expect(unknown.status).toBe(404);
    // the accountant can read the archive but has no upload capability, so cannot link
    const denied = await h.call('POST', `/archive/items/${item.body.id}/links`, { token: tokens.accountant!, body: { documentNumber: doc.number } });
    expect(denied.status).toBe(403);

    const detail = await h.call('GET', `/archive/items/${item.body.id}`, { token: tokens.accountant! });
    expect(detail.body.links.map((l: { number: string }) => l.number)).toEqual([doc.number]);
    const back = await h.call('GET', `/archive/by-document/${doc.id}`, { token: tokens.accountant! });
    expect(back.body.items.map((i: { id: string }) => i.id)).toEqual([item.body.id]);
    // an employee has no archive access: nothing is returned
    const none = await h.call('GET', `/archive/by-document/${doc.id}`, { token: tokens.employee! });
    expect(none.body.items).toEqual([]);

    // search by the linked document's number or supplier: only with archive.crossSearch
    const ids = async (token: string, q: string) => ((await h.call('GET', `/archive/items?q=${encodeURIComponent(q)}`, { token })).body.items as { id: string }[]).map((i) => i.id);
    expect(await ids(tokens.accountsadmin!, doc.number)).toContain(item.body.id);
    expect(await ids(tokens.accountsadmin!, 'Delta')).toContain(item.body.id);
    expect(await ids(tokens.accountant!, doc.number)).not.toContain(item.body.id); // reads the archive, no cross search
    expect(await ids(tokens.accountant!, 'Delta')).not.toContain(item.body.id);
    const deny = await h.call('PUT', `/access/users/${h.ids.accountsadmin}/capabilities`, { token: tokens.cfo!, body: { overrides: [{ key: 'archive.crossSearch', effect: 'deny' }] } });
    expect(deny.status).toBe(204);
    expect(await ids(tokens.accountsadmin!, 'Delta')).not.toContain(item.body.id);
    await h.call('PUT', `/access/users/${h.ids.accountsadmin}/capabilities`, { token: tokens.cfo!, body: { overrides: [] } });

    const un = await h.call('DELETE', `/archive/items/${item.body.id}/links/${doc.id}`, { token: tokens.accountsadmin! });
    expect(un.status).toBe(204);
    const after = await h.call('GET', `/archive/items/${item.body.id}`, { token: tokens.accountant! });
    expect(after.body.links).toEqual([]);
    const audit = await h.pool.query(`SELECT action FROM audit_log WHERE entity_id = $1 AND action IN ('link','unlink') ORDER BY seq`, [item.body.id]);
    expect(audit.rows.map((r) => r.action)).toEqual(['link', 'unlink']);
  });
});
