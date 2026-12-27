import { afterAll, beforeAll, expect } from 'vitest';
import { startHarness, type Harness } from '../harness.js';
import type { AutomationEngine } from '../../../src/application/automation-engine.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const token: { value: string } = { value: '' };

beforeAll(async () => {
  h.value = await startHarness({ AUTOMATION_BATCH: '25', AUTOMATION_WEBHOOK_PER_MINUTE: '1000' });
  token.value = await h.value.login('cfo');
}, 240_000);

afterAll(async () => {
  await h.value?.stop();
});

export const node = (id: string, kind: string, config: Record<string, unknown>) => ({ id, kind, labelEn: id, labelAr: id, x: 0, y: 0, config });

export const edge = (from: string, to: string, when: string | null = null) => ({ from, to, when });

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function newWorkflow(name: string): Promise<string> {
  const created = await h.value.call('POST', '/automation/workflows', {
    token: token.value,
    body: { nameEn: name, nameAr: name, ownerUserId: h.value.ids['cfo'], actingUserId: h.value.ids['cfo'] },
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  return created.body.id as string;
}

export async function save(id: string, nodes: unknown[], edges: { from: string; to: string; when: string | null }[]) {
  const saved = await h.value.call('PUT', `/automation/workflows/${id}/definition`, { token: token.value, body: { definition: { version: 1, nodes, edges } } });
  expect(saved.status, JSON.stringify(saved.body)).toBe(200);
  return saved.body as { issues: { code: string }[] };
}

export async function publish(id: string) {
  const published = await h.value.call('POST', `/automation/workflows/${id}/publish`, { token: token.value, body: {} });
  expect(published.status, JSON.stringify(published.body)).toBe(200);
}

export async function webhookToken(id: string): Promise<string> {
  const issued = await h.value.call('POST', `/automation/workflows/${id}/tokens`, { token: token.value, body: { label: 'test' } });
  return issued.body.token as string;
}

export const post = (whToken: string, body: Record<string, unknown>, key?: string) =>
  h.value.call('POST', `/automation/webhook/${whToken}`, { body, ...(key ? { headers: { 'idempotency-key': key } } : {}) });

export const runOf = async (workflowId: string) =>
  (await h.value.pool.query<{ id: string; status: string; reason_code: string | null }>(
    'SELECT id, status, reason_code FROM automation_runs WHERE workflow_id = $1 ORDER BY created_at DESC',
    [workflowId],
  )).rows;

export const stepsOf = async (runId: string) =>
  (await h.value.pool.query<{ node_id: string; status: string; reason_code: string | null; error: string | null }>(
    'SELECT node_id, status, reason_code, error FROM automation_steps WHERE run_id = $1 ORDER BY seq',
    [runId],
  )).rows;

export async function pumpUntil(engine: AutomationEngine, check: () => Promise<boolean>, rounds = 60, gap = 60): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await engine.tick();
    if (await check()) return;
    await sleep(gap);
  }
  throw new Error('the engine did not reach the expected state in time');
}

export const raisedPaper = (summary: string, submit: boolean) => ({
  action: 'create_paper',
  typeCode: 'CDV',
  siteFrom: 'fixed',
  siteId: h.value.sites.F1,
  creatorFrom: 'fixed',
  creatorId: h.value.ids['employee'],
  summary,
  amount: '10.00',
  currency: 'EGP',
  values: { payee: 'automation', paymentMethod: 'cash', purpose: 'automation' },
  submit,
});
