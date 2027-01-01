import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';
import type { AutomationEngine } from '../../src/application/automation-engine.js';

/**
 * His template model: the canvas belongs to a paper TYPE, so a reference inside it is instance-relative
 * by default - the paper in this run - or an upstream node's output. A hand-picked paper is only an
 * explicit, labelled choice. All three shapes are exercised here against real runs.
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

async function paper(summary: string): Promise<string> {
  const created = await h.call('POST', '/documents', {
    token,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary, amount: '10.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'reference' } },
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  return created.body.id as string;
}

async function workflow(nodes: unknown[], edges: { from: string; to: string; when: string | null }[]): Promise<string> {
  const created = await h.call('POST', '/automation/workflows', {
    token, body: { nameEn: 'paper reference', nameAr: 'paper reference', ownerUserId: h.ids['cfo'], actingUserId: h.ids['cfo'] },
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  const id = created.body.id as string;
  const saved = await h.call('PUT', `/automation/workflows/${id}/definition`, { token, body: { definition: { version: 1, nodes, edges } } });
  expect(saved.status, JSON.stringify(saved.body)).toBe(200);
  expect((saved.body as { issues: unknown[] }).issues).toEqual([]);
  expect((await h.call('POST', `/automation/workflows/${id}/publish`, { token, body: {} })).status).toBe(200);
  return id;
}

const createPaper = (summary: string) => ({
  action: 'create_paper', typeCode: 'CDV', siteFrom: 'fixed', siteId: h.sites.F1, creatorFrom: 'acting_account',
  summary, amount: '10.00', currency: 'EGP', values: { payee: 'automation', paymentMethod: 'cash', purpose: 'reference' }, submit: false,
});

async function pumpUntil(engine: AutomationEngine, check: () => Promise<boolean>, rounds = 80, gap = 60): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await engine.tick();
    if (await check()) return;
    await sleep(gap);
  }
  throw new Error('the engine did not reach the expected state in time');
}

const runOf = async (workflowId: string) =>
  (await h.pool.query<{ id: string; status: string; document_id: string | null }>(
    'SELECT id, status, document_id FROM automation_runs WHERE workflow_id = $1 ORDER BY created_at DESC', [workflowId],
  )).rows;

const purposeOf = async (id: string) =>
  (await h.pool.query<{ purpose?: string }>('SELECT payload->>\'purpose\' AS purpose FROM documents WHERE id = $1', [id])).rows[0]?.purpose;

describe('which paper a canvas node works on', () => {
  it('writes on the paper an upstream node produced, and on a fixed paper only when it says so', async () => {
    const fixed = await paper('the fixed paper');
    const id = await workflow([
      node('t', 'trigger', { type: 'webhook' }),
      node('c', 'action', createPaper('paper made by the canvas')),
      node('by-node', 'action', { action: 'set_field', target: { ref: 'node', nodeId: 'c' }, field: 'purpose', value: 'written by the node reference' }),
      node('by-fixed', 'action', { action: 'set_field', target: { ref: 'fixed', documentId: fixed }, field: 'purpose', value: 'written by the fixed reference' }),
      node('e', 'end', {}),
    ], [edge('t', 'c'), edge('c', 'by-node'), edge('by-node', 'by-fixed'), edge('by-fixed', 'e')]);
    const issued = await h.call('POST', `/automation/workflows/${id}/tokens`, { token, body: { label: 'test' } });
    expect((await h.call('POST', `/automation/webhook/${issued.body.token}`, { body: { name: 'x' }, headers: { 'idempotency-key': 'ref-1' } })).status).toBe(202);
    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

    const run = (await runOf(id))[0]!;
    expect(await purposeOf(run.document_id!)).toBe('written by the node reference');
    expect(await purposeOf(fixed)).toBe('written by the fixed reference');
  });

  it('keeps the two legacy targets working on a board saved before the reference existed', async () => {
    const id = await workflow([
      node('t', 'trigger', { type: 'webhook' }),
      node('c', 'action', createPaper('paper made by the canvas')),
      node('legacy', 'action', { action: 'set_field', target: 'created_paper', field: 'purpose', value: 'written by the old target' }),
      node('e', 'end', {}),
    ], [edge('t', 'c'), edge('c', 'legacy'), edge('legacy', 'e')]);
    const issued = await h.call('POST', `/automation/workflows/${id}/tokens`, { token, body: { label: 'test' } });
    expect((await h.call('POST', `/automation/webhook/${issued.body.token}`, { body: { name: 'y' }, headers: { 'idempotency-key': 'ref-2' } })).status).toBe(202);
    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');
    const run = (await runOf(id))[0]!;
    expect(await purposeOf(run.document_id!)).toBe('written by the old target');
  });
});
