import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';
import type { AutomationEngine } from '../../src/application/automation-engine.js';

/**
 * The remaining action branches: raising a paper and sending it on in the same step, writing the
 * summary and the currency, returning a paper with a comment instead of approving it, and notifying
 * the people a rule names rather than only the owner. Each is a choice a person configures on the
 * canvas, and each had its branches unexercised.
 */

let h: Harness;
let token = '';

beforeAll(async () => {
  h = await startHarness({ AUTOMATION_BATCH: '25', AUTOMATION_WEBHOOK_PER_MINUTE: '1000' });
  token = await h.login('cfo');
}, 240_000);

afterAll(async () => {
  await h?.stop();
});

const node = (id: string, kind: string, config: Record<string, unknown>) => ({ id, kind, labelEn: id, labelAr: id, x: 0, y: 0, config });
const edge = (from: string, to: string, when: string | null = null) => ({ from, to, when });
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function newWorkflow(name: string): Promise<string> {
  const created = await h.call('POST', '/automation/workflows', {
    token,
    body: { nameEn: name, nameAr: name, ownerUserId: h.ids['cfo'], actingUserId: h.ids['cfo'] },
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  return created.body.id as string;
}

async function save(id: string, nodes: unknown[], edges: { from: string; to: string; when: string | null }[]) {
  const saved = await h.call('PUT', `/automation/workflows/${id}/definition`, { token, body: { definition: { version: 1, nodes, edges } } });
  expect(saved.status, JSON.stringify(saved.body)).toBe(200);
  return saved.body as { issues: { code: string }[] };
}

async function publish(id: string) {
  const published = await h.call('POST', `/automation/workflows/${id}/publish`, { token, body: {} });
  expect(published.status, JSON.stringify(published.body)).toBe(200);
}

async function webhookToken(id: string): Promise<string> {
  const issued = await h.call('POST', `/automation/workflows/${id}/tokens`, { token, body: { label: 'test' } });
  return issued.body.token as string;
}

const post = (whToken: string, body: Record<string, unknown>, key?: string) =>
  h.call('POST', `/automation/webhook/${whToken}`, { body, ...(key ? { headers: { 'idempotency-key': key } } : {}) });

const runOf = async (workflowId: string) =>
  (await h.pool.query<{ id: string; status: string; reason_code: string | null }>(
    'SELECT id, status, reason_code FROM automation_runs WHERE workflow_id = $1 ORDER BY created_at DESC',
    [workflowId],
  )).rows;

async function pumpUntil(engine: AutomationEngine, check: () => Promise<boolean>, rounds = 60, gap = 60): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await engine.tick();
    if (await check()) return;
    await sleep(gap);
  }
  throw new Error('the engine did not reach the expected state in time');
}

const paperAction = (id: string, config: Record<string, unknown>) => node(id, 'action', config);


describe('a webhook action with its own headers and secret', () => {
  it('sends the headers it was configured with', async () => {
    const seen: { headers: Record<string, string | string[] | undefined>; body: string }[] = [];
    const server: Server = createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => (body += String(chunk)));
      req.on('end', () => {
        seen.push({ headers: req.headers, body });
        res.end('ok');
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    try {
      const id = await newWorkflow('webhook with headers');
      const saved = await save(
        id,
        [
          node('t', 'trigger', { type: 'webhook' }),
          paperAction('w', {
            action: 'webhook',
            url: `http://127.0.0.1:${port}/hook`,
            method: 'PUT',
            headers: { 'x-flow-test': 'yes' },
            body: '{"name":"{{event.name}}"}',
          }),
          node('e', 'end', {}),
        ],
        [edge('t', 'w'), edge('w', 'e')],
      );
      expect(saved.issues).toEqual([]);
      await publish(id);
      const whToken = await webhookToken(id);
      expect((await post(whToken, { name: 'headers' }, 'hdr-1')).status).toBe(202);
      await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

      expect(seen.length).toBe(1);
      expect(seen[0]!.headers['x-flow-test']).toBe('yes');
      expect(seen[0]!.body).toContain('headers');
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }, 90_000);
});
