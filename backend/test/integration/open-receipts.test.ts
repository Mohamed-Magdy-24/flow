import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'cfo', 'gm', 'finance', 'accountant', 'deptmanager']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

/** A CDV submitted by the employee, waiting at its first stage. */
async function inReview(): Promise<string> {
  const d = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Receipt check', amount: '100.00', currency: 'EGP', payload: { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts' } },
  });
  expect(d.status).toBe(201);
  expect((await h.call('POST', `/documents/${d.body.id}/submit`, { token: tokens.employee!, body: { version: d.body.version } })).status).toBe(204);
  return d.body.id as string;
}

const open = (id: string, as: string) => h.call('GET', `/documents/${id}`, { token: tokens[as]! });
const receipts = (id: string, as: string) => h.call('GET', `/documents/${id}/opens`, { token: tokens[as]! });

describe('opened receipts', () => {
  it('records the GM, the CFO and finance opening a paper, and shows each receipt to the others', async () => {
    const id = await inReview();
    // The creator opening their own paper leaves no receipt: the receipts belong to the leadership group.
    expect((await open(id, 'employee')).status).toBe(200);
    expect((await open(id, 'deptmanager')).status).toBe(200);

    for (const who of ['gm', 'cfo', 'finance', 'accountant']) expect((await open(id, who)).status).toBe(200);

    const seen = await receipts(id, 'gm');
    expect(seen.status).toBe(200);
    const names = seen.body.items.map((x: { name: string }) => x.name).sort();
    expect(names).toEqual(['Amal Accountant', 'Chadi CFO', 'Fares Finance Manager', 'Gamal General Manager']);
    for (const item of seen.body.items) {
      expect(item.publicId).toMatch(/^FL-\d+$/);
      expect(item.openCount).toBe(1);
      expect(new Date(item.firstOpenedAt).getTime()).toBeLessThanOrEqual(new Date(item.lastOpenedAt).getTime());
    }
  });

  it('counts a second open and moves the last time, without losing the first', async () => {
    const id = await inReview();
    await open(id, 'cfo');
    const first = (await receipts(id, 'cfo')).body.items.find((x: { name: string }) => x.name === 'Chadi CFO');
    await open(id, 'cfo');
    const again = (await receipts(id, 'gm')).body.items.find((x: { name: string }) => x.name === 'Chadi CFO');
    expect(again.openCount).toBe(2);
    expect(again.firstOpenedAt).toBe(first.firstOpenedAt);
    expect(new Date(again.lastOpenedAt).getTime()).toBeGreaterThanOrEqual(new Date(first.lastOpenedAt).getTime());
  });

  it('keeps the receipts away from accounts outside the group', async () => {
    const id = await inReview();
    expect((await receipts(id, 'employee')).status).toBe(403);
    expect((await receipts(id, 'deptmanager')).status).toBe(403);
  });

  it('follows a per-account deny: a finance manager who may not keep receipts sees none', async () => {
    const id = await inReview();
    const denied = await h.call('PUT', `/access/users/${h.ids.finance!}/capabilities`, { token: tokens.cfo!, body: { overrides: [{ key: 'documents.openReceipts', effect: 'deny' }] } });
    expect(denied.status).toBe(204);
    expect((await open(id, 'finance')).status).toBe(200);
    expect((await receipts(id, 'finance')).status).toBe(403);
    const asCfo = await receipts(id, 'cfo');
    expect(asCfo.body.items.some((x: { name: string }) => x.name === 'Fares Finance Manager')).toBe(false);
    const cleared = await h.call('PUT', `/access/users/${h.ids.finance!}/capabilities`, { token: tokens.cfo!, body: { overrides: [] } });
    expect(cleared.status).toBe(202);
    expect((await h.call('POST', `/privilege-changes/${cleared.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
    expect((await receipts(id, 'finance')).status).toBe(200);
  });
});
