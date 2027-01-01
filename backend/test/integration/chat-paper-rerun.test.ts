import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2', 'deptmanager']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => { await h?.stop(); });

async function paper(): Promise<string> {
  const r = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Paper to run again', amount: '25.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'run again' } },
  });
  const id = (r.body as { id: string }).id;
  // Sent into its cycle, so it is a paper a manager can open rather than a private draft.
  const detail = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
  await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: (detail.body as { version: number }).version } });
  return id;
}

async function sentToManager(): Promise<{ conversationId: string; documentId: string }> {
  const documentId = await paper();
  const conv = await h.call('POST', '/dm/conversations', { token: tokens.employee!, body: { userId: h.ids.deptmanager } });
  const conversationId = (conv.body as { id: string }).id;
  await h.call('POST', `/dm/conversations/${conversationId}/messages`, {
    token: tokens.employee!, body: { body: '', documentId },
  });
  return { conversationId, documentId };
}

/**
 * His section 14, and his decision on it: "run it through a cycle once" on a paper received in a chat
 * makes a NEW paper of the same type on the same cycle, filled from the received one, sent to walk the
 * cycle. The received paper is never reopened, and the new paper is the runner's own.
 */
describe('running a received paper through its cycle once', () => {
  it('raises a new paper from the received one and sends it to walk, leaving the original alone', async () => {
    const { conversationId, documentId } = await sentToManager();
    const before = await h.call('GET', `/documents/${documentId}`, { token: tokens.employee! });
    const run = await h.call('POST', `/dm/conversations/${conversationId}/papers/${documentId}/rerun`, {
      token: tokens.employee!,
    });
    expect(run.status, JSON.stringify(run.body)).toBe(201);
    const created = run.body as { id: string; number: string | null };
    expect(created.id).not.toBe(documentId);
    // The new paper is a paper of the same type, raised by the person who pressed the button, and it is
    // already walking rather than sitting as a draft.
    const fresh = await h.call('GET', `/documents/${created.id}`, { token: tokens.employee! });
    const freshBody = fresh.body as { typeCode: string; status: string; creatorId: string; summary: string; currentStep: number | null; payload: {[key: string]: unknown} };
    expect(freshBody.typeCode).toBe('CDV');
    expect(freshBody.creatorId).toBe(h.ids.employee);
    expect(freshBody.summary).toBe('Paper to run again');
    expect(freshBody.payload.payee).toBe('Acme');
    expect(freshBody.status).not.toBe('DRAFT');
    expect(freshBody.currentStep).not.toBeNull();
    // The received paper is untouched: same status, same step, same revision.
    const after = await h.call('GET', `/documents/${documentId}`, { token: tokens.employee! });
    const beforeBody = before.body as { status: string; currentStep: number | null; revision: number };
    const afterBody = after.body as { status: string; currentStep: number | null; revision: number };
    expect(afterBody.status).toBe(beforeBody.status);
    expect(afterBody.currentStep).toBe(beforeBody.currentStep);
    expect(afterBody.revision).toBe(beforeBody.revision);
  });

  it('tells the person who raised it that it moved to the next stage', async () => {
    const { conversationId, documentId } = await sentToManager();
    const run = await h.call('POST', `/dm/conversations/${conversationId}/papers/${documentId}/rerun`, {
      token: tokens.employee!,
    });
    const created = run.body as { id: string };
    const list = await h.call('GET', '/notifications?limit=50', { token: tokens.employee! });
    const items = (list.body as { items: { event: string; documentId: string | null; payload: { holderNames?: string } }[] }).items;
    const moved = items.find((item) => item.event === 'stage_moved' && item.documentId === created.id);
    expect(moved).toBeTruthy();
    // The notice says who holds the paper now, not only that it moved.
    expect((moved!.payload.holderNames ?? '').length).toBeGreaterThan(0);
  });

  it('refuses a stranger to the chat and a paper the chat does not carry', async () => {
    const { conversationId, documentId } = await sentToManager();
    const stranger = await h.call('POST', `/dm/conversations/${conversationId}/papers/${documentId}/rerun`, {
      token: tokens.employee2!,
    });
    expect([403, 404]).toContain(stranger.status);
    const other = await paper();
    const notCarried = await h.call('POST', `/dm/conversations/${conversationId}/papers/${other}/rerun`, {
      token: tokens.employee!,
    });
    expect(notCarried.status).toBe(404);
  });
});
