import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'factorymanager', 'cfo']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function approvedPr(): Promise<{ id: string; version: number }> {
  const r = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'PR', siteId: h.sites.F1, summary: 'Purchase flow test', amount: null, currency: null, payload: { description: 'Test bearings', requiredBy: '2026-12-20' } },
  });
  expect(r.status).toBe(201);
  const { id } = r.body as { id: string };
  const act = async (action: string, as: string, body: Record<string, unknown> = {}) => {
    const d = await h.call('GET', `/documents/${id}`, { token: tokens[as]! });
    const version = (d.body as { version: number }).version;
    return h.call('POST', `/documents/${id}/${action}`, { token: tokens[as]!, body: { version, ...body } });
  };
  expect((await act('submit', 'employee')).status).toBe(204);
  expect((await act('approve', 'deptmanager')).status).toBe(204);
  expect((await act('approve', 'factorymanager')).status).toBe(204);
  const d = await h.call('GET', `/documents/${id}`, { token: tokens.cfo! });
  return { id, version: (d.body as { version: number }).version };
}

describe('purchasing action', () => {
  it('marks an AT_PURCHASING requisition as purchased (APPROVED) and notifies the creator', async () => {
    const { id, version } = await approvedPr();
    const before = await h.call('GET', `/documents/${id}`, { token: tokens.cfo! });
    expect((before.body as { status: string }).status).toBe('AT_PURCHASING');

    const r = await h.call('POST', `/documents/${id}/purchase`, { token: tokens.cfo!, body: { version, note: 'Ordered from Delta Supplies, PO 4521' } });
    expect(r.status).toBe(204);

    const after = await h.call('GET', `/documents/${id}`, { token: tokens.cfo! });
    expect((after.body as { status: string }).status).toBe('APPROVED');
    const handover = (after.body as { handover: { kind: string }[] }).handover;
    expect(handover.some((x) => x.kind === 'purchase')).toBe(true);

    const notes = await h.call('GET', '/notifications?page=1&page_size=5', { token: tokens.employee! });
    const events = (notes.body as { items: { event: string }[] }).items.map((n) => n.event);
    expect(events).toContain('purchased');
  });

  it('rejects purchase from a non-purchasing role and on the wrong state', async () => {
    const { id, version } = await approvedPr();
    expect((await h.call('POST', `/documents/${id}/purchase`, { token: tokens.employee!, body: { version } })).status).toBe(403);
    const r = await h.call('POST', `/documents/${id}/purchase`, { token: tokens.cfo!, body: { version } });
    expect(r.status).toBe(204);
    // second purchase on a now-APPROVED document conflicts
    const again = await h.call('POST', `/documents/${id}/purchase`, { token: tokens.cfo!, body: { version: version + 1 } });
    expect(again.status).toBe(409);
  });
});
