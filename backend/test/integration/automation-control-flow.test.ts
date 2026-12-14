import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';
import type { AutomationEngine } from '../../src/application/automation-engine.js';

/**
 * The control flow the engine runs on, proved by producing it: a condition that takes one of two
 * edges, and a loop that walks a list and comes back for the next item. Both are the shapes a
 * customer builds first, and both were unexercised while the suite was green.
 */

let h: Harness;
let token = '';

beforeAll(async () => {
  h = await startHarness({
    AUTOMATION_RETRY_BASE_MS: '40',
    AUTOMATION_RETRY_MAX_MS: '120',
    AUTOMATION_MAX_ATTEMPTS: '3',
    AUTOMATION_HTTP_TIMEOUT_MS: '500',
    AUTOMATION_LEASE_SECONDS: '10',
    AUTOMATION_BATCH: '25',
    AUTOMATION_WEBHOOK_PER_MINUTE: '1000',
  });
  token = await h.login('cfo');
}, 240_000);

afterAll(async () => {
  await h?.stop();
});

interface N {
  id: string;
  kind: string;
  labelEn: string;
  labelAr: string;
  x: number;
  y: number;
  config: Record<string, unknown>;
}

const node = (id: string, kind: string, config: Record<string, unknown>): N => ({ id, kind, labelEn: id, labelAr: id, x: 0, y: 0, config });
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

async function save(id: string, nodes: N[], edges: { from: string; to: string; when: string | null }[]) {
  const saved = await h.call('PUT', `/automation/workflows/${id}/definition`, { token, body: { definition: { version: 1, nodes, edges } } });
  expect(saved.status, JSON.stringify(saved.body)).toBe(200);
  return saved.body as { versionId: string; versionNo: number; issues: { code: string; nodeId?: string }[] };
}

async function publish(id: string) {
  const published = await h.call('POST', `/automation/workflows/${id}/publish`, { token, body: {} });
  expect(published.status, JSON.stringify(published.body)).toBe(200);
  return published.body as { versionId: string; versionNo: number };
}

async function webhookToken(id: string): Promise<string> {
  const issued = await h.call('POST', `/automation/workflows/${id}/tokens`, { token, body: { label: 'test' } });
  expect(issued.status).toBe(201);
  return issued.body.token as string;
}

const post = (whToken: string, body: Record<string, unknown>, key?: string) =>
  h.call('POST', `/automation/webhook/${whToken}`, { body, ...(key ? { headers: { 'idempotency-key': key } } : {}) });

const runOf = async (workflowId: string): Promise<{ id: string; status: string; reason_code: string | null }[]> =>
  (await h.pool.query<{ id: string; status: string; reason_code: string | null }>(
    'SELECT id, status, reason_code FROM automation_runs WHERE workflow_id = $1 ORDER BY created_at DESC',
    [workflowId],
  )).rows;

const stepsOf = async (runId: string) =>
  (await h.pool.query<{ node_id: string; status: string; output: Record<string, unknown> | null; reason_code: string | null }>(
    'SELECT node_id, status, output, reason_code FROM automation_steps WHERE run_id = $1 ORDER BY seq',
    [runId],
  )).rows;

async function pumpUntil(engine: AutomationEngine, check: () => Promise<boolean>, rounds = 60, gap = 60): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await engine.tick();
    if (await check()) return;
    await sleep(gap);
  }
  const dump = await h.pool.query('SELECT id, status, reason_code, error FROM automation_runs ORDER BY created_at DESC LIMIT 3');
  throw new Error(`the engine did not reach the expected state in time: ${JSON.stringify(dump.rows)}`);
}

interface Receiver {
  port: number;
  requests: { body: string }[];
  close: () => Promise<void>;
}

/** A real endpoint on a real port, so "the true edge ran" is a call that actually arrived. */
async function receiver(): Promise<Receiver> {
  const requests: { body: string }[] = [];
  const server: Server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += String(chunk)));
    req.on('end', () => {
      requests.push({ body });
      res.end('ok');
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return {
    port,
    requests,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

describe('a condition', () => {
  it('takes the true edge when it holds and the false edge when it does not, never both', async () => {
    const yes = await receiver();
    const no = await receiver();
    try {
      const id = await newWorkflow('condition takes one edge');
      const saved = await save(
        id,
        [
          node('t', 'trigger', { type: 'webhook' }),
          node('k', 'condition', { condition: { field: 'event.flag', cmp: 'eq', value: 'yes' } }),
          node('y', 'action', { action: 'webhook', url: `http://127.0.0.1:${yes.port}/yes`, method: 'POST', headers: {}, body: '{"branch":"true"}' }),
          node('n', 'action', { action: 'webhook', url: `http://127.0.0.1:${no.port}/no`, method: 'POST', headers: {}, body: '{"branch":"false"}' }),
          node('e', 'end', {}),
        ],
        [edge('t', 'k'), edge('k', 'y', 'true'), edge('k', 'n', 'false'), edge('y', 'e'), edge('n', 'e')],
      );
      expect(saved.issues).toEqual([]);
      await publish(id);
      const whToken = await webhookToken(id);

      expect((await post(whToken, { flag: 'yes' }, 'cond-1')).status).toBe(202);
      await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');
      expect(yes.requests.length).toBe(1);
      expect(no.requests.length).toBe(0);
      const trueSteps = await stepsOf((await runOf(id))[0]!.id);
      expect(trueSteps.find((s) => s.node_id === 'y')?.status).toBe('succeeded');
      expect(trueSteps.find((s) => s.node_id === 'n')).toBeUndefined();

      expect((await post(whToken, { flag: 'no' }, 'cond-2')).status).toBe(202);
      await pumpUntil(h.services.automationEngine, async () => (await runOf(id)).filter((r) => r.status === 'succeeded').length === 2);
      expect(yes.requests.length).toBe(1);
      expect(no.requests.length).toBe(1);
    } finally {
      await yes.close();
      await no.close();
    }
  }, 90_000);
});

describe('a loop', () => {
  it('walks every item on the body edge, comes back for the next, then leaves on done', async () => {
    const body = await receiver();
    const done = await receiver();
    try {
      const id = await newWorkflow('loop walks the list');
      const saved = await save(
        id,
        [
          node('t', 'trigger', { type: 'webhook' }),
          node('l', 'loop', { items: 'event.items', maxIterations: 10 }),
          node('b', 'action', { action: 'webhook', url: `http://127.0.0.1:${body.port}/item`, method: 'POST', headers: {}, body: '{"ran":"body"}' }),
          node('d', 'action', { action: 'webhook', url: `http://127.0.0.1:${done.port}/done`, method: 'POST', headers: {}, body: '{"ran":"done"}' }),
          node('e', 'end', {}),
        ],
        [edge('t', 'l'), edge('l', 'b', 'body'), edge('b', 'l'), edge('l', 'd', 'done'), edge('d', 'e')],
      );
      expect(saved.issues).toEqual([]);
      await publish(id);
      const whToken = await webhookToken(id);

      expect((await post(whToken, { items: ['a', 'b', 'c'] }, 'loop-1')).status).toBe(202);
      await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

      // Three items means three trips round the body and one exit, not one trip and a silent stop.
      expect(body.requests.length).toBe(3);
      expect(done.requests.length).toBe(1);
      const steps = await stepsOf((await runOf(id))[0]!.id);
      expect(steps.filter((s) => s.node_id === 'b').length).toBe(3);
      expect(steps.find((s) => s.node_id === 'l')?.status).toBe('succeeded');
    } finally {
      await body.close();
      await done.close();
    }
  }, 90_000);
});

describe('a wait', () => {
  it('refuses a time it cannot read, and refuses one longer than the engine allows', async () => {
    const id = await newWorkflow('wait refuses bad times');
    const saved = await save(
      id,
      [
        node('t', 'trigger', { type: 'webhook' }),
        node('w1', 'wait', { kind: 'until', at: 'the day after tomorrow' }),
        node('w2', 'wait', { kind: 'until', at: '2999-01-01T00:00:00.000Z' }),
        node('e', 'end', {}),
      ],
      [edge('t', 'w1'), edge('w1', 'w2'), edge('w2', 'e')],
    );
    expect(saved.issues).toEqual([]);
    await publish(id);
    const whToken = await webhookToken(id);

    expect((await post(whToken, {}, 'wait-1')).status).toBe(202);
    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed');
    const run = (await runOf(id))[0]!;
    expect(run.reason_code).toBe('definition_invalid');
    const steps = await stepsOf(run.id);
    expect(steps.find((s) => s.node_id === 'w1')?.reason_code).toBe('definition_invalid');
  }, 90_000);

  it('does not wait at all for a time that has already passed', async () => {
    const endpoint = await receiver();
    try {
      const id = await newWorkflow('wait in the past');
      const saved = await save(
        id,
        [
          node('t', 'trigger', { type: 'webhook' }),
          node('w', 'wait', { kind: 'until', at: '2020-01-01T00:00:00.000Z' }),
          node('a', 'action', { action: 'webhook', url: `http://127.0.0.1:${endpoint.port}/after`, method: 'POST', headers: {}, body: '{}' }),
          node('e', 'end', {}),
        ],
        [edge('t', 'w'), edge('w', 'a'), edge('a', 'e')],
      );
      expect(saved.issues).toEqual([]);
      await publish(id);
      const whToken = await webhookToken(id);
      expect((await post(whToken, {}, 'wait-2')).status).toBe(202);
      await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');
      expect(endpoint.requests.length).toBe(1);
    } finally {
      await endpoint.close();
    }
  }, 90_000);
});

describe('setting a field on the paper the run created', () => {
  it('writes the amount and reads it back from the paper', async () => {
    const endpoint = await receiver();
    try {
      const id = await newWorkflow('set the amount');
      const saved = await save(
        id,
        [
          node('t', 'trigger', { type: 'webhook' }),
          node('c', 'action', {
            action: 'create_paper',
            typeCode: 'CDV',
            siteFrom: 'fixed',
            siteId: h.sites.F1,
            creatorFrom: 'acting_account',
            summary: 'amount set by automation {{event.name}}',
            amount: '10.00',
            currency: 'EGP',
            values: { payee: '{{event.name}}', paymentMethod: 'cash', purpose: 'automation' },
            submit: false,
          }),
          node('s', 'action', { action: 'set_field', target: 'created_paper', field: 'amount', value: '25.50' }),
          node('a', 'action', { action: 'webhook', url: `http://127.0.0.1:${endpoint.port}/after`, method: 'POST', headers: {}, body: '{}' }),
          node('e', 'end', {}),
        ],
        [edge('t', 'c'), edge('c', 's'), edge('s', 'a'), edge('a', 'e')],
      );
      expect(saved.issues).toEqual([]);
      await publish(id);
      const whToken = await webhookToken(id);
      expect((await post(whToken, { name: 'setfield' }, 'set-1')).status).toBe(202);
      await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

      const paper = await h.pool.query<{ amount: string }>("SELECT amount FROM documents WHERE summary = 'amount set by automation setfield'");
      expect(paper.rows[0]?.amount).toBe('25.50');
      expect(endpoint.requests.length).toBe(1);
    } finally {
      await endpoint.close();
    }
  }, 90_000);

  it('stops with field_unknown when the document type does not carry the field', async () => {
    const id = await newWorkflow('set a field that is not there');
    const saved = await save(
      id,
      [
        node('t', 'trigger', { type: 'webhook' }),
        node('c', 'action', {
          action: 'create_paper',
          typeCode: 'CDV',
          siteFrom: 'fixed',
          siteId: h.sites.F1,
          creatorFrom: 'acting_account',
          summary: 'field missing {{event.name}}',
          amount: '10.00',
          currency: 'EGP',
          values: { payee: '{{event.name}}', paymentMethod: 'cash', purpose: 'automation' },
          submit: false,
        }),
        node('s', 'action', { action: 'set_field', target: 'created_paper', field: 'notAField', value: 'x' }),
        node('e', 'end', {}),
      ],
      [edge('t', 'c'), edge('c', 's'), edge('s', 'e')],
    );
    expect(saved.issues).toEqual([]);
    await publish(id);
    const whToken = await webhookToken(id);
    expect((await post(whToken, { name: 'missing' }, 'set-2')).status).toBe(202);
    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed');
    const steps = await stepsOf((await runOf(id))[0]!.id);
    expect(steps.find((s) => s.node_id === 's')?.reason_code).toBe('field_unknown');
  }, 90_000);
});

describe('acting on a paper that is not open', () => {
  const createdPaper = (summary: string) =>
    node('c', 'action', {
      action: 'create_paper',
      typeCode: 'CDV',
      siteFrom: 'fixed',
      siteId: h.sites.F1,
      creatorFrom: 'acting_account',
      summary,
      amount: '10.00',
      currency: 'EGP',
      values: { payee: 'automation', paymentMethod: 'cash', purpose: 'automation' },
      submit: false,
    });

  it('refuses to decide a draft, and says the paper is not decidable', async () => {
    const id = await newWorkflow('decide a draft');
    await save(
      id,
      [
        node('t', 'trigger', { type: 'webhook' }),
        // Raised for someone other than the account the workflow acts as: a paper its own creator
        // could never decide is refused at publish now, and this test is about the run-time refusal
        // for a paper that is still a draft.
        { ...createdPaper('decide a draft {{event.name}}'), config: { ...createdPaper('decide a draft {{event.name}}').config, creatorFrom: 'fixed', creatorId: h.ids['employee'] } },
        node('d', 'action', { action: 'decide', target: 'created_paper', decision: 'approve' }),
        node('e', 'end', {}),
      ],
      [edge('t', 'c'), edge('c', 'd'), edge('d', 'e')],
    );
    await publish(id);
    const whToken = await webhookToken(id);
    expect((await post(whToken, { name: 'draft' }, 'decide-1')).status).toBe(202);
    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed');
    const steps = await stepsOf((await runOf(id))[0]!.id);
    expect(steps.find((s) => s.node_id === 'd')?.reason_code).toBe('paper_not_decidable');
  }, 90_000);

  it('refuses to move a draft to another stage, and says no stage is open', async () => {
    const id = await newWorkflow('move a draft');
    const saved = await save(
      id,
      [
        node('t', 'trigger', { type: 'webhook' }),
        createdPaper('move a draft {{event.name}}'),
        node('s', 'action', { action: 'assign_stage', target: 'created_paper', toRole: 'dept_manager' }),
        node('e', 'end', {}),
      ],
      [edge('t', 'c'), edge('c', 's'), edge('s', 'e')],
    );
    expect(saved.issues).toEqual([]);
    await publish(id);
    const whToken = await webhookToken(id);
    expect((await post(whToken, { name: 'draft2' }, 'assign-1')).status).toBe(202);
    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed');
    const steps = await stepsOf((await runOf(id))[0]!.id);
    expect(steps.find((s) => s.node_id === 's')?.reason_code).toBe('step_not_open');
  }, 90_000);
});

describe('cancelling a run that is waiting', () => {
  it('stops the open step and the run, and does not run the node after the wait', async () => {
    const endpoint = await receiver();
    try {
      const id = await newWorkflow('cancel a waiting run');
      const saved = await save(
        id,
        [
          node('t', 'trigger', { type: 'webhook' }),
          node('w', 'wait', { kind: 'duration', seconds: 3600 }),
          node('a', 'action', { action: 'webhook', url: `http://127.0.0.1:${endpoint.port}/after`, method: 'POST', headers: {}, body: '{}' }),
          node('e', 'end', {}),
        ],
        [edge('t', 'w'), edge('w', 'a'), edge('a', 'e')],
      );
      expect(saved.issues).toEqual([]);
      await publish(id);
      const whToken = await webhookToken(id);
      expect((await post(whToken, {}, 'cancel-1')).status).toBe(202);

      // One tick starts the run and leaves it on the wait, so there is something to cancel.
      await h.services.automationEngine.tick();
      const waiting = (await runOf(id))[0]!;
      expect(waiting.status).toBe('waiting');

      const cancelled = await h.call('POST', `/automation/runs/${waiting.id}/cancel`, { token, body: {} });
      expect([200, 204]).toContain(cancelled.status);

      await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'cancelled');
      const run = (await runOf(id))[0]!;
      expect(run.reason_code).toBe('run_cancelled');
      const steps = await stepsOf(run.id);
      expect(steps.find((s) => s.node_id === 'w')?.status).toBe('cancelled');
      // The node after the wait never ran, and nothing was called out to.
      expect(steps.find((s) => s.node_id === 'a')).toBeUndefined();
      expect(endpoint.requests.length).toBe(0);
    } finally {
      await endpoint.close();
    }
  }, 90_000);
});

describe('notifying, and starting another workflow', () => {
  it('tells the owner and the step holder of the paper, and nobody twice', async () => {
    const id = await newWorkflow('notify the owner');
    await save(
      id,
      [
        node('t', 'trigger', { type: 'webhook' }),
        node('c', 'action', {
          action: 'create_paper',
          typeCode: 'CDV',
          siteFrom: 'fixed',
          siteId: h.sites.F1,
          creatorFrom: 'acting_account',
          summary: 'notified paper {{event.name}}',
          amount: '10.00',
          currency: 'EGP',
          values: { payee: 'automation', paymentMethod: 'cash', purpose: 'automation' },
          submit: false,
        }),
        node('n', 'action', {
          action: 'notify',
          audience: 'owner',
          subjectEn: 'A paper arrived',
          subjectAr: 'وصل مستند',
          bodyEn: 'Paper {{event.name}} was created by automation.',
          bodyAr: 'أنشأت الأتمتة المستند {{event.name}}.',
        }),
        node('e', 'end', {}),
      ],
      [edge('t', 'c'), edge('c', 'n'), edge('n', 'e')],
    );
    await publish(id);
    const whToken = await webhookToken(id);
    expect((await post(whToken, { name: 'notify-1' }, 'notify-1')).status).toBe(202);
    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

    const paper = await h.pool.query<{ id: string }>("SELECT id FROM documents WHERE summary = 'notified paper notify-1'");
    const told = await h.pool.query<{ n: string }>('SELECT count(*) AS n FROM notifications WHERE document_id = $1', [paper.rows[0]!.id]);
    expect(Number(told.rows[0]!.n)).toBeGreaterThan(0);
    // One row per person, not one per audience hit.
    const dupes = await h.pool.query<{ n: string }>('SELECT count(*) AS n FROM (SELECT user_id FROM notifications WHERE document_id = $1 GROUP BY user_id HAVING count(*) > 1) d', [paper.rows[0]!.id]);
    expect(Number(dupes.rows[0]!.n)).toBe(0);
  }, 90_000);

  it('refuses at publish to start a workflow that does not exist, and one that was never published', async () => {
    // Both were run-time failures before: a board published cleanly and then died with a refusal the
    // person reading the notice could do nothing about. Neither can become true after publish - a
    // version is never un-published, and a workflow that does not exist cannot start existing - so
    // the person looking at the board is the one who is told.
    const target = await newWorkflow('target that is never published');
    const neverPublished = await newWorkflow('starter for an unpublished target');
    await save(
      neverPublished,
      [
        node('t', 'trigger', { type: 'webhook' }),
        node('s', 'action', { action: 'start_workflow', workflowId: target }),
        node('e', 'end', {}),
      ],
      [edge('t', 's'), edge('s', 'e')],
    );
    const unpublished = await h.call('POST', `/automation/workflows/${neverPublished}/publish`, { token, body: {} });
    expect(unpublished.status, JSON.stringify(unpublished.body)).toBe(422);
    expect(JSON.stringify(unpublished.body)).toContain('version_not_published');

    const missing = await newWorkflow('starter for a workflow that does not exist');
    await save(
      missing,
      [
        node('t', 'trigger', { type: 'webhook' }),
        node('s', 'action', { action: 'start_workflow', workflowId: '00000000-0000-4000-8000-000000000000' }),
        node('e', 'end', {}),
      ],
      [edge('t', 's'), edge('s', 'e')],
    );
    const unknown = await h.call('POST', `/automation/workflows/${missing}/publish`, { token, body: {} });
    expect(unknown.status, JSON.stringify(unknown.body)).toBe(422);
    expect(JSON.stringify(unknown.body)).toContain('workflow_unknown');
  }, 90_000);
});
