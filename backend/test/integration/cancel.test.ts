import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'cfo', 'gm']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const act = async (id: string, as: string, action: string, body: Record<string, unknown> = {}) => {
  const d = await h.call('GET', `/documents/${id}`, { token: tokens[as]! });
  const version = (d.body as { version: number }).version;
  return h.call('POST', `/documents/${id}/${action}`, { token: tokens[as]!, body: { version, ...body } });
};

async function inReviewPr(summary: string): Promise<string> {
  const r = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'PR', siteId: h.sites.F1, summary, amount: null, currency: null, payload: { description: 'Steel brackets', requiredBy: '2026-12-20' } },
  });
  expect(r.status).toBe(201);
  const { id } = r.body as { id: string };
  expect((await act(id, 'employee', 'submit')).status).toBe(204);
  return id;
}

describe('CFO cancel', () => {
  it('cancels an in-review document with a reason, records handover and notifies the creator', async () => {
    const id = await inReviewPr('Cancel flow test requisition');
    const reason = 'Budget frozen for this quarter';
    const r = await act(id, 'cfo', 'cancel', { reason });
    expect(r.status).toBe(204);

    const d = await h.call('GET', `/documents/${id}`, { token: tokens.cfo! });
    const body = d.body as { status: string; returnedComment: string | null; actions: { cancel: boolean }; handover: { kind: string; reason: string | null }[] };
    expect(body.status).toBe('CANCELLED');
    expect(body.returnedComment).toBe(reason);
    expect(body.actions.cancel).toBe(false);
    expect(body.handover.some((x) => x.kind === 'cancel' && x.reason === reason)).toBe(true);

    const notes = await h.call('GET', '/notifications?page=1&page_size=5', { token: tokens.employee! });
    const events = (notes.body as { items: { event: string }[] }).items.map((n) => n.event);
    expect(events).toContain('cancelled');

    // no further actions possible on a cancelled document
    const ver = (d.body as { version: number }).version;
    expect((await h.call('POST', `/documents/${id}/approve`, { token: tokens.deptmanager!, body: { version: ver } })).status).toBe(409);
  });

  it('rejects cancel from a normal approver, a short reason, and a document not in review', async () => {
    const id = await inReviewPr('Cancel permission test');
    expect((await act(id, 'deptmanager', 'cancel', { reason: 'Not his call at all' })).status).toBe(403);
    expect((await act(id, 'cfo', 'cancel', { reason: 'short' })).status).toBe(422);

    // draft cannot be cancelled by CFO
    const draft = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PR', siteId: h.sites.F1, summary: 'Cancel state guard', amount: null, currency: null, payload: { description: 'Pallets', requiredBy: '2026-12-20' } },
    });
    const { id: draftId, version: draftVersion } = draft.body as { id: string; version: number };
    expect((await h.call('POST', `/documents/${draftId}/cancel`, { token: tokens.cfo!, body: { version: draftVersion, reason: 'Cannot cancel a draft' } })).status).toBe(409);

    expect((await act(id, 'gm', 'cancel', { reason: 'Duplicate request, closing it' })).status).toBe(204);
    const again = await act(id, 'cfo', 'cancel', { reason: 'Trying to cancel it twice' });
    expect(again.status).toBe(409);
  });
});
