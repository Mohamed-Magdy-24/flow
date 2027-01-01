import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * His decision on the webhook case: a payload may name the paper the run is about, by id or by number, and
 * that becomes the run's paper. A payload naming no paper leaves the run with none - and a payload naming a
 * paper that does not exist is refused where the caller can see it.
 */
let h: Harness;
let token = '';
beforeAll(async () => {
  h = await startHarness({ AUTOMATION_BATCH: '25', AUTOMATION_WEBHOOK_PER_MINUTE: '1000' });
  token = await h.login('cfo');
}, 240_000);
afterAll(async () => { await h?.stop(); });

const node = (id: string, kind: string, config: Record<string, unknown>) => ({ id, kind, labelEn: id, labelAr: id, x: 0, y: 0, config });
const edge = (from: string, to: string, when: string | null = null) => ({ from, to, when });
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function paper(summary: string): Promise<{ id: string; number: string }> {
  const created = await h.call('POST', '/documents', {
    token, body: { typeCode: 'CDV', siteId: h.sites.F1, summary, amount: '10.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'webhook' } },
  });
  const id = created.body.id as string;
  const detail = await h.call('GET', `/documents/${id}`, { token });
  await h.call('POST', `/documents/${id}/submit`, { token, body: { version: (detail.body as { version: number }).version } });
  const after = await h.call('GET', `/documents/${id}`, { token });
  return { id, number: (after.body as { number: string }).number };
}

async function liveWorkflow(): Promise<string> {
  const created = await h.call('POST', '/automation/workflows', {
    token, body: { nameEn: 'webhook paper', nameAr: 'webhook paper', ownerUserId: h.ids['cfo'], actingUserId: h.ids['cfo'] },
  });
  const id = created.body.id as string;
  const saved = await h.call('PUT', `/automation/workflows/${id}/definition`, {
    token,
    body: { definition: { version: 1, nodes: [node('t', 'trigger', { type: 'webhook' }), node('e', 'end', {})], edges: [edge('t', 'e')] } },
  });
  expect(saved.status, JSON.stringify(saved.body)).toBe(200);
  expect((await h.call('POST', `/automation/workflows/${id}/publish`, { token, body: {} })).status).toBe(200);
  const issued = await h.call('POST', `/automation/workflows/${id}/tokens`, { token, body: { label: 'test' } });
  return issued.body.token as string;
}

const post = (whToken: string, body: Record<string, unknown>, key: string) =>
  h.call('POST', `/automation/webhook/${whToken}`, { body, headers: { 'idempotency-key': key } });

describe('a webhook payload that names its paper', () => {
  it('carries the paper by id, and the run is about that paper', async () => {
    const target = await paper('named by id');
    const whToken = await liveWorkflow();
    expect((await post(whToken, { documentId: target.id }, 'wp-1')).status).toBe(202);
    const ev = await h.pool.query<{ document_id: string | null }>(
      "SELECT document_id FROM automation_events WHERE type = 'webhook' ORDER BY created_at DESC LIMIT 1",
    );
    expect(ev.rows[0]!.document_id).toBe(target.id);
    for (let i = 0; i < 40; i += 1) {
      await h.services.automationEngine.tick();
      const runs = await h.pool.query<{ document_id: string | null; status: string }>(
        "SELECT document_id, status FROM automation_runs ORDER BY created_at DESC LIMIT 1",
      );
      if (runs.rows[0]?.status === 'succeeded') {
        expect(runs.rows[0].document_id).toBe(target.id);
        return;
      }
      await sleep(40);
    }
    throw new Error('the run did not finish');
  });

  it('carries the paper by its number too', async () => {
    const target = await paper('named by number');
    const whToken = await liveWorkflow();
    expect((await post(whToken, { documentNumber: target.number }, 'wp-2')).status).toBe(202);
    const ev = await h.pool.query<{ document_id: string | null }>(
      "SELECT document_id FROM automation_events WHERE type = 'webhook' ORDER BY created_at DESC LIMIT 1",
    );
    expect(ev.rows[0]!.document_id).toBe(target.id);
  });

  it('refuses a payload that names a paper that does not exist', async () => {
    const whToken = await liveWorkflow();
    const refused = await post(whToken, { documentId: '11111111-1111-1111-1111-111111111111' }, 'wp-3');
    expect([404, 422]).toContain(refused.status);
    expect(JSON.stringify(refused.body)).toContain('unknown');
  });
});
