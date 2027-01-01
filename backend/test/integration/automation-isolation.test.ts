import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';
import type { AutomationEngine } from '../../src/application/automation-engine.js';

/**
 * His requirement on the template model: every paper runs its own instance of the canvas, with no shared
 * state between instances, so thousands of papers on one template at the same moment cannot interfere.
 * These runs are real: separate rows, separate papers, driven at the same time through one engine.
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

async function template(withWait = false): Promise<string> {
  const created = await h.call('POST', '/automation/workflows', {
    token, body: { nameEn: 'one template many papers', nameAr: 'one template many papers', ownerUserId: h.ids['cfo'], actingUserId: h.ids['cfo'] },
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  const id = created.body.id as string;
  const saved = await h.call('PUT', `/automation/workflows/${id}/definition`, {
    token,
    body: {
      definition: {
        version: 1,
        nodes: [
          node('t', 'trigger', { type: 'webhook' }),
          ...(withWait ? [node('w', 'wait', { kind: 'duration', seconds: 1 })] : []),
          node('c', 'action', {
            action: 'create_paper', typeCode: 'CDV', siteFrom: 'fixed', siteId: h.sites.F1, creatorFrom: 'acting_account',
            summary: 'run {{event.name}}', amount: '10.00', currency: 'EGP',
            values: { payee: 'automation', paymentMethod: 'cash', purpose: 'isolation' }, submit: false,
          }),
          node('e', 'end', {}),
        ],
        edges: withWait ? [edge('t', 'w'), edge('w', 'c'), edge('c', 'e')] : [edge('t', 'c'), edge('c', 'e')],
      },
    },
  });
  expect(saved.status, JSON.stringify(saved.body)).toBe(200);
  expect((saved.body as { issues: unknown[] }).issues).toEqual([]);
  const published = await h.call('POST', `/automation/workflows/${id}/publish`, { token, body: {} });
  expect(published.status, JSON.stringify(published.body)).toBe(200);
  return id;
}

async function webhookToken(id: string): Promise<string> {
  const issued = await h.call('POST', `/automation/workflows/${id}/tokens`, { token, body: { label: 'test' } });
  return issued.body.token as string;
}

const post = (whToken: string, body: Record<string, unknown>, key: string) =>
  h.call('POST', `/automation/webhook/${whToken}`, { body, headers: { 'idempotency-key': key } });

const runsOf = async (workflowId: string) =>
  (await h.pool.query<{ id: string; status: string; document_id: string | null }>(
    'SELECT id, status, document_id FROM automation_runs WHERE workflow_id = $1 ORDER BY created_at',
    [workflowId],
  )).rows;

async function pumpUntil(engine: AutomationEngine, check: () => Promise<boolean>, rounds = 80, gap = 60): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await engine.tick();
    if (await check()) return;
    await sleep(gap);
  }
  throw new Error('the engine did not reach the expected state in time');
}

describe('two papers running one template at the same moment', () => {
  it('gives each run its own paper and never one run the other paper', async () => {
    const id = await template();
    const whToken = await webhookToken(id);
    // Both signals are accepted before the engine moves, so the two runs really are in flight together.
    const accepted = await Promise.all([post(whToken, { name: 'first' }, 'iso-1'), post(whToken, { name: 'second' }, 'iso-2')]);
    expect(accepted.map((r) => r.status)).toEqual([202, 202]);
    await pumpUntil(h.services.automationEngine, async () => (await runsOf(id)).filter((r) => r.status === 'succeeded').length === 2);

    const runs = await runsOf(id);
    expect(runs).toHaveLength(2);
    const papers = runs.map((r) => r.document_id);
    expect(new Set(papers).size).toBe(2);
    expect(papers.every(Boolean)).toBe(true);
    // Each paper carries the summary of its own run's event, so neither run wrote the other's paper.
    const rows = await h.pool.query<{ id: string; summary: string }>(
      'SELECT id, summary FROM documents WHERE id = ANY($1)', [papers],
    );
    const byId = new Map(rows.rows.map((row) => [row.id, row.summary]));
    expect([...byId.values()].sort()).toEqual(['run first', 'run second']);
    // Every step belongs to exactly one run: nothing is shared between the two instances.
    const steps = await h.pool.query<{ run_id: string }>(
      'SELECT run_id FROM automation_steps WHERE run_id = ANY($1)', [runs.map((r) => r.id)],
    );
    const perRun = new Map<string, number>();
    for (const step of steps.rows) perRun.set(step.run_id, (perRun.get(step.run_id) ?? 0) + 1);
    expect(perRun.size).toBe(2);
    expect([...perRun.values()].every((count) => count > 0)).toBe(true);
  });

  it('really holds two runs in flight at the same moment, each waiting on its own', async () => {
    const id = await template(true);
    const whToken = await webhookToken(id);
    await Promise.all([post(whToken, { name: 'one' }, 'live-1'), post(whToken, { name: 'two' }, 'live-2')]);
    // One tick moves both runs to the wait; a single query then sees two runs waiting at once, which is
    // what "in flight together" means. This is not a simulation: two rows, two papers, one engine.
    await pumpUntil(h.services.automationEngine, async () => (await runsOf(id)).filter((r) => r.status === 'waiting').length === 2, 40, 30);
    const waiting = await runsOf(id);
    expect(waiting.filter((r) => r.status === 'waiting')).toHaveLength(2);
    await pumpUntil(h.services.automationEngine, async () => (await runsOf(id)).filter((r) => r.status === 'succeeded').length === 2, 120, 80);
    const done = await runsOf(id);
    expect(new Set(done.map((r) => r.document_id)).size).toBe(2);
  });

  it('keeps the two runs on the same template version they started on', async () => {
    const id = await template();
    const whToken = await webhookToken(id);
    await Promise.all([post(whToken, { name: 'alpha' }, 'ver-1'), post(whToken, { name: 'beta' }, 'ver-2')]);
    await pumpUntil(h.services.automationEngine, async () => (await runsOf(id)).length === 2);
    const versions = await h.pool.query<{ version_id: string; n: string }>(
      'SELECT version_id, count(*) OVER () AS n FROM automation_runs WHERE workflow_id = $1', [id],
    );
    // One template version, and every run names it: the pin that protects papers in flight.
    expect(new Set(versions.rows.map((row) => row.version_id)).size).toBe(1);
    expect(String(versions.rows[0]?.n)).toBe('2');
  });
});
