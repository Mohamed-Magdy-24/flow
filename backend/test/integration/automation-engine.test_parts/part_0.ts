import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import { afterAll, beforeAll, expect } from 'vitest';
import { startHarness, type Harness } from '../harness.js';
import type { AutomationEngine } from '../../../src/application/automation-engine.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const token: { value: string } = { value: '' };

export const employeeToken: { value: string } = { value: '' };

beforeAll(async () => {
  h.value = await startHarness({
    AUTOMATION_RETRY_BASE_MS: '40',
    AUTOMATION_RETRY_MAX_MS: '120',
    AUTOMATION_MAX_ATTEMPTS: '3',
    AUTOMATION_HTTP_TIMEOUT_MS: '250',
    AUTOMATION_LEASE_SECONDS: '10',
    AUTOMATION_BATCH: '25',
    AUTOMATION_WEBHOOK_PER_MINUTE: '1000',
  });
  token.value = await h.value.login('cfo');
  employeeToken.value = await h.value.login('employee');
}, 240_000);

afterAll(async () => {
  await h.value?.stop();
});

export interface N {
  id: string;
  kind: string;
  labelEn: string;
  labelAr: string;
  x: number;
  y: number;
  config: Record<string, unknown>;
}

export const node = (id: string, kind: string, config: Record<string, unknown>): N => ({ id, kind, labelEn: id, labelAr: id, x: 0, y: 0, config });

export const edge = (from: string, to: string, when: string | null = null) => ({ from, to, when });

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function newWorkflow(name: string, acting = 'cfo'): Promise<string> {
  const created = await h.value.call('POST', '/automation/workflows', {
    token: token.value,
    body: { nameEn: name, nameAr: name, ownerUserId: h.value.ids['cfo'], actingUserId: h.value.ids[acting] },
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  return created.body.id as string;
}

export async function save(id: string, nodes: N[], edges: { from: string; to: string; when: string | null }[]) {
  const saved = await h.value.call('PUT', `/automation/workflows/${id}/definition`, { token: token.value, body: { definition: { version: 1, nodes, edges } } });
  expect(saved.status, JSON.stringify(saved.body)).toBe(200);
  return saved.body as { versionId: string; versionNo: number; issues: { code: string; nodeId?: string }[] };
}

export async function publish(id: string) {
  const published = await h.value.call('POST', `/automation/workflows/${id}/publish`, { token: token.value, body: {} });
  expect(published.status, JSON.stringify(published.body)).toBe(200);
  return published.body as { versionId: string; versionNo: number };
}

export async function webhookToken(id: string): Promise<string> {
  const issued = await h.value.call('POST', `/automation/workflows/${id}/tokens`, { token: token.value, body: { label: 'test' } });
  expect(issued.status).toBe(201);
  return issued.body.token as string;
}

export const post = (whToken: string, body: Record<string, unknown>, key?: string) =>
  h.value.call('POST', `/automation/webhook/${whToken}`, { body, ...(key ? { headers: { 'idempotency-key': key } } : {}) });

export async function pumpUntil(engine: AutomationEngine, check: () => Promise<boolean>, rounds = 60, gap = 60): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await engine.tick();
    if (await check()) return;
    await sleep(gap);
  }
  const dump = await h.value.pool.query('SELECT r.id, r.status, r.reason_code, r.error FROM automation_runs r ORDER BY r.created_at DESC LIMIT 3');
  const steps = await h.value.pool.query('SELECT node_id, status, attempt, reason_code, error FROM automation_steps ORDER BY created_at DESC LIMIT 6');
  throw new Error(`the engine did not reach the expected state in time: ${JSON.stringify({ runs: dump.rows, steps: steps.rows })}`);
}

export interface Receiver {
  port: number;
  requests: { headers: IncomingHttpHeaders; body: string }[];
  server: Server;
  close: () => Promise<void>;
}

export async function receiver(handler: (req: { headers: IncomingHttpHeaders; body: string }, res: import('node:http').ServerResponse) => void, port?: number): Promise<Receiver> {
  const requests: { headers: IncomingHttpHeaders; body: string }[] = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += String(chunk)));
    req.on('end', () => {
      requests.push({ headers: req.headers, body });
      handler({ headers: req.headers, body }, res);
    });
  });
  await new Promise<void>((resolve) => server.listen(port ?? 0, '127.0.0.1', resolve));
  const address = server.address();
  const boundPort = typeof address === 'object' && address ? address.port : 0;
  return {
    port: boundPort,
    requests,
    server,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

export const runOf = async (workflowId: string): Promise<{ id: string; status: string; version_id: string }[]> =>
  (await h.value.pool.query<{ id: string; status: string; version_id: string }>(
    'SELECT id, status, version_id FROM automation_runs WHERE workflow_id = $1 ORDER BY created_at DESC',
    [workflowId],
  )).rows;

export const stepsOf = async (runId: string): Promise<{ id: string; node_id: string; status: string; attempt: number; reason_code: string | null; error: string | null }[]> =>
  (await h.value.pool.query<{ id: string; node_id: string; status: string; attempt: number; reason_code: string | null; error: string | null }>(
    'SELECT id, node_id, status, attempt, reason_code, error FROM automation_steps WHERE run_id = $1 ORDER BY seq',
    [runId],
  )).rows;

export const attemptsOf = async (stepId: string): Promise<{ attempt_no: number; outcome: string; reason_code: string | null; response_status: number | null }[]> =>
  (await h.value.pool.query<{ attempt_no: number; outcome: string; reason_code: string | null; response_status: number | null }>(
    'SELECT attempt_no, outcome, reason_code, response_status FROM automation_step_attempts WHERE step_id = $1 ORDER BY attempt_no',
    [stepId],
  )).rows;

export const papersNamed = async (summary: string): Promise<number> => {
  const r = await h.value.pool.query<{ n: string }>('SELECT count(*) AS n FROM documents WHERE summary = $1', [summary]);
  return Number(r.rows[0]?.n ?? 0);
};

export async function webhookWorkflow(name: string, url: string, options: { timeoutMs?: number; alsoCreatePaper?: boolean } = {}) {
  const id = await newWorkflow(name);
  const nodes = [
    node('t', 'trigger', { type: 'webhook' }),
    ...(options.alsoCreatePaper
      ? [
          node('c', 'action', {
            action: 'create_paper',
            typeCode: 'CDV',
            siteFrom: 'fixed',
            siteId: h.value.sites.F1,
            creatorFrom: 'acting_account',
            summary: `auto ${name} {{event.name}}`,
            amount: '10.00',
            currency: 'EGP',
            values: { payee: '{{event.name}}', paymentMethod: 'cash', purpose: 'automation' },
            submit: false,
          }),
        ]
      : []),
    node('w', 'action', { action: 'webhook', url, method: 'POST', headers: {}, body: '{"name":"{{event.name}}"}', ...(options.timeoutMs ? { timeoutMs: options.timeoutMs } : {}) }),
    node('e', 'end', {}),
  ];
  const edges = [
    edge('t', options.alsoCreatePaper ? 'c' : 'w'),
    ...(options.alsoCreatePaper ? [edge('c', 'w')] : []),
    edge('w', 'e'),
  ];
  const saved = await save(id, nodes, edges);
  expect(saved.issues).toEqual([]);
  await publish(id);
  return { id, whToken: await webhookToken(id) };
}
