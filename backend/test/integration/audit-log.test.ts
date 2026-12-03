import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'cfo']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('audit log screen API', () => {
  it('lists entries with actor and document number for CFO and filters by user and document', async () => {
    const r = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PR', siteId: h.sites.F1, summary: 'Audit trail check requisition', amount: null, currency: null, payload: { description: 'Air filters', requiredBy: '2026-12-20' } },
    });
    expect(r.status).toBe(201);
    const { id } = r.body as { id: string };
    const d = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    const version = (d.body as { version: number }).version;
    expect((await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version } })).status).toBe(204);
    const after = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    const number = (after.body as { number: string }).number;
    expect(number).toMatch(/^PR-/);

    const list = await h.call('GET', '/audit-log', { token: tokens.cfo! });
    expect(list.status).toBe(200);
    const body = list.body as { items: { action: string; actorEmail: string | null; documentNumber: string | null }[]; total: number };
    expect(body.total).toBeGreaterThan(0);
    expect(body.items.some((i) => i.action === 'submit' && i.documentNumber === number)).toBe(true);

    const byDoc = await h.call('GET', `/audit-log?document=${encodeURIComponent(number)}`, { token: tokens.cfo! });
    const byDocBody = byDoc.body as { items: { documentNumber: string | null }[]; total: number };
    expect(byDocBody.total).toBeGreaterThanOrEqual(2);
    expect(byDocBody.items.every((i) => i.documentNumber === number)).toBe(true);

    const byUser = await h.call('GET', '/audit-log?user=employee', { token: tokens.cfo! });
    const byUserBody = byUser.body as { items: { actorEmail: string | null }[]; total: number };
    expect(byUserBody.total).toBeGreaterThan(0);
    expect(byUserBody.items.every((i) => i.actorEmail?.includes('employee'))).toBe(true);
  });

  it('rejects non-privileged roles', async () => {
    expect((await h.call('GET', '/audit-log', { token: tokens.employee! })).status).toBe(403);
  });
});
