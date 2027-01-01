import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2', 'deptmanager', 'cfo']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => { await h?.stop(); });

async function paper(as: string): Promise<string> {
  const r = await h.call('POST', '/documents', {
    token: tokens[as]!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Paper in a message', amount: '10.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'chat' } },
  });
  return (r.body as { id: string }).id;
}

/**
 * His section 14: "Sending a paper to someone ... or he types the ID directly". A direct message may
 * name a paper, the thread shows it as a paper, and the message never hands over a paper its sender
 * could not open.
 */
describe('sending a paper in a direct message', () => {
  it('carries the paper, with its number and summary, in the thread', async () => {
    const id = await paper('employee');
    const conv = await h.call('POST', '/dm/conversations', { token: tokens.employee!, body: { userId: h.ids.deptmanager } });
    const conversationId = (conv.body as { id: string }).id;
    const sent = await h.call('POST', `/dm/conversations/${conversationId}/messages`, {
      token: tokens.employee!, body: { body: '', documentId: id },
    });
    expect(sent.status, JSON.stringify(sent.body)).toBe(201);
    expect((sent.body as { document_id: string }).document_id).toBe(id);
    const thread = await h.call('GET', `/dm/conversations/${conversationId}/messages`, { token: tokens.deptmanager! });
    const row = (thread.body as { items: { document_id: string | null; document_summary: string | null }[] }).items.at(-1)!;
    expect(row.document_id).toBe(id);
    // A draft has no number yet; the thread still knows which paper it is.
    expect(row.document_summary).toBe('Paper in a message');
  });

  it('refuses a paper the sender may not open', async () => {
    const id = await paper('employee');
    const conv = await h.call('POST', '/dm/conversations', { token: tokens.cfo!, body: { userId: h.ids.deptmanager } });
    const conversationId = (conv.body as { id: string }).id;
    // The CFO can open it, so the check has to be against someone who cannot: an employee of another site.
    const foreign = await h.call('POST', `/dm/conversations/${conversationId}/messages`, {
      token: tokens.employee2!, body: { body: '', documentId: id },
    });
    expect([403, 404]).toContain(foreign.status);
  });

  it('needs text or a paper, and nothing else', async () => {
    const conv = await h.call('POST', '/dm/conversations', { token: tokens.employee!, body: { userId: h.ids.deptmanager } });
    const conversationId = (conv.body as { id: string }).id;
    const empty = await h.call('POST', `/dm/conversations/${conversationId}/messages`, { token: tokens.employee!, body: { body: '   ' } });
    expect(empty.status).toBe(422);
  });
});
