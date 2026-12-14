import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';
import { composeServices } from '../../src/composition.js';
import { createPool } from '../../src/infrastructure/db/pool.js';
import type { AutomationEngine } from '../../src/application/automation-engine.js';

let h: Harness;
let token = '';
let employeeToken = '';

/**
 * The automation engine, proved by producing the failure, not by describing it: a slow endpoint, a
 * dead one, one that never answers, the same event twice, a process that dies mid-run, and a workflow
 * edited while a run is in flight.
 */
beforeAll(async () => {
  h = await startHarness({
    AUTOMATION_RETRY_BASE_MS: '40',
    AUTOMATION_RETRY_MAX_MS: '120',
    AUTOMATION_MAX_ATTEMPTS: '3',
    AUTOMATION_HTTP_TIMEOUT_MS: '250',
    AUTOMATION_LEASE_SECONDS: '10',
    AUTOMATION_BATCH: '25',
    AUTOMATION_WEBHOOK_PER_MINUTE: '1000',
  });
  token = await h.login('cfo');
  employeeToken = await h.login('employee');
}, 240_000);

afterAll(async () => {
  await h?.stop();
});

// ---------------------------------------------------------------- helpers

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

async function newWorkflow(name: string, acting = 'cfo'): Promise<string> {
  const created = await h.call('POST', '/automation/workflows', {
    token,
    body: { nameEn: name, nameAr: name, ownerUserId: h.ids['cfo'], actingUserId: h.ids[acting] },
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

/** Ticks until the condition holds, or fails the wait. The gap lets a backoff elapse. */
async function pumpUntil(engine: AutomationEngine, check: () => Promise<boolean>, rounds = 60, gap = 60): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await engine.tick();
    if (await check()) return;
    await sleep(gap);
  }
  const dump = await h.pool.query('SELECT r.id, r.status, r.reason_code, r.error FROM automation_runs r ORDER BY r.created_at DESC LIMIT 3');
  const steps = await h.pool.query('SELECT node_id, status, attempt, reason_code, error FROM automation_steps ORDER BY created_at DESC LIMIT 6');
  throw new Error(`the engine did not reach the expected state in time: ${JSON.stringify({ runs: dump.rows, steps: steps.rows })}`);
}

interface Receiver {
  port: number;
  requests: { headers: IncomingHttpHeaders; body: string }[];
  server: Server;
  close: () => Promise<void>;
}

/** A local endpoint the engine can actually talk to, so slow, dead and silent are real. */
async function receiver(handler: (req: { headers: IncomingHttpHeaders; body: string }, res: import('node:http').ServerResponse) => void, port?: number): Promise<Receiver> {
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

const runOf = async (workflowId: string): Promise<{ id: string; status: string; version_id: string }[]> =>
  (await h.pool.query<{ id: string; status: string; version_id: string }>(
    'SELECT id, status, version_id FROM automation_runs WHERE workflow_id = $1 ORDER BY created_at DESC',
    [workflowId],
  )).rows;

const stepsOf = async (runId: string): Promise<{ id: string; node_id: string; status: string; attempt: number; reason_code: string | null; error: string | null }[]> =>
  (await h.pool.query<{ id: string; node_id: string; status: string; attempt: number; reason_code: string | null; error: string | null }>(
    'SELECT id, node_id, status, attempt, reason_code, error FROM automation_steps WHERE run_id = $1 ORDER BY seq',
    [runId],
  )).rows;

const attemptsOf = async (stepId: string): Promise<{ attempt_no: number; outcome: string; reason_code: string | null; response_status: number | null }[]> =>
  (await h.pool.query<{ attempt_no: number; outcome: string; reason_code: string | null; response_status: number | null }>(
    'SELECT attempt_no, outcome, reason_code, response_status FROM automation_step_attempts WHERE step_id = $1 ORDER BY attempt_no',
    [stepId],
  )).rows;

const papersNamed = async (summary: string): Promise<number> => {
  const r = await h.pool.query<{ n: string }>('SELECT count(*) AS n FROM documents WHERE summary = $1', [summary]);
  return Number(r.rows[0]?.n ?? 0);
};

/** The workflow shape the resilience cases share: a webhook arrives, an action calls an endpoint. */
async function webhookWorkflow(name: string, url: string, options: { timeoutMs?: number; alsoCreatePaper?: boolean } = {}) {
  const id = await newWorkflow(name);
  const nodes = [
    node('t', 'trigger', { type: 'webhook' }),
    ...(options.alsoCreatePaper
      ? [
          node('c', 'action', {
            action: 'create_paper',
            typeCode: 'CDV',
            siteFrom: 'fixed',
            siteId: h.sites.F1,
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

// ---------------------------------------------------------------- the six cases

describe('a slow endpoint', () => {
  it('times out, is retried with the same idempotency key, and is not duplicated', async () => {
    let first = true;
    const endpoint = await receiver((_req, res) => {
      if (first) {
        first = false;
        setTimeout(() => res.end('late'), 900);
        return;
      }
      res.end('ok');
    });
    try {
      const { id, whToken } = await webhookWorkflow('slow endpoint', `http://127.0.0.1:${endpoint.port}/hook`, { timeoutMs: 200 });
      expect((await post(whToken, { name: 'slow' }, 'slow-1')).status).toBe(202);
      await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

      const steps = await stepsOf((await runOf(id))[0]!.id);
      const call = steps.find((s) => s.node_id === 'w')!;
      expect(call.status).toBe('succeeded');
      expect(call.attempt).toBe(2);
      const attempts = await attemptsOf(call.id);
      expect(attempts.map((a) => a.outcome)).toEqual(['timeout', 'succeeded']);
      // The endpoint was called twice and the second call carried the same key: one effect, not two.
      expect(endpoint.requests.length).toBe(2);
      const keys = new Set(endpoint.requests.map((r) => r.headers['idempotency-key']));
      expect(keys.size).toBe(1);
    } finally {
      await endpoint.close();
    }
  }, 60_000);
});

describe('the network being down', () => {
  it('fails, backs off, and succeeds on a later attempt without a second effect', async () => {
    // A port that was open and is now closed: a real connection refused, not a mocked one.
    const probe = await receiver((_req, res) => res.end('probe'));
    const port = probe.port;
    await probe.close();

    const { id, whToken } = await webhookWorkflow('network down', `http://127.0.0.1:${port}/hook`);
    expect((await post(whToken, { name: 'down' }, 'down-1')).status).toBe(202);

    await h.services.automationEngine.tick();
    const run = (await runOf(id))[0]!;
    const firstSteps = await stepsOf(run.id);
    const failed = firstSteps.find((s) => s.node_id === 'w')!;
    expect(failed.status).toBe('failed');
    expect(failed.reason_code).toBe('outbound_network_error');
    const scheduled = await h.pool.query<{ next_attempt_at: Date | null }>('SELECT next_attempt_at FROM automation_steps WHERE id = $1', [failed.id]);
    expect(scheduled.rows[0]!.next_attempt_at).not.toBeNull();

    const endpoint = await receiver((_req, res) => res.end('ok'), port);
    try {
      await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');
      const attempts = await attemptsOf(failed.id);
      expect(attempts[0]!.outcome).toBe('failed');
      expect(attempts[attempts.length - 1]!.outcome).toBe('succeeded');
      expect(endpoint.requests.length).toBe(1);
    } finally {
      await endpoint.close();
    }
  }, 60_000);
});

describe('an endpoint that never answers', () => {
  it('exhausts its attempts, dead-letters with the real error, and a replay delivers it', async () => {
    let answer = false;
    const endpoint = await receiver((_req, res) => {
      if (answer) res.end('ok');
      // Otherwise the socket is left open: no answer, ever.
    });
    try {
      const { id, whToken } = await webhookWorkflow('never answers', `http://127.0.0.1:${endpoint.port}/hook`, { timeoutMs: 150 });
      expect((await post(whToken, { name: 'silent' }, 'silent-1')).status).toBe(202);
      await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed', 80, 80);

      const run = (await runOf(id))[0]!;
      const dead = (await stepsOf(run.id)).find((s) => s.node_id === 'w')!;
      expect(dead.status).toBe('dead');
      expect(dead.reason_code).toBe('outbound_timeout');
      expect(dead.attempt).toBe(3);
      const attempts = await attemptsOf(dead.id);
      expect(attempts.length).toBe(3);
      expect(attempts.every((a) => a.outcome === 'timeout')).toBe(true);

      // A person can read why: the owner was told, with the reason code and the error.
      const notice = await h.pool.query<{ payload: Record<string, unknown> }>(
        `SELECT payload FROM notifications WHERE event = 'automation_run_failed' AND payload->>'runId' = $1`,
        [run.id],
      );
      expect(notice.rows.length).toBe(1);
      expect(notice.rows[0]!.payload['reasonCode']).toBe('outbound_timeout');

      answer = true;
      const replayed = await h.call('POST', `/automation/steps/${dead.id}/replay`, { token });
      expect(replayed.status, JSON.stringify(replayed.body)).toBe(204);
      await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');
      const after = await attemptsOf(dead.id);
      expect(after.length).toBe(4);
      expect(after[3]!.outcome).toBe('succeeded');
    } finally {
      await endpoint.close();
    }
  }, 90_000);
});

describe('the same event delivered twice', () => {
  it('makes one run, one paper and one outbound call', async () => {
    const endpoint = await receiver((_req, res) => res.end('ok'));
    try {
      const { id, whToken } = await webhookWorkflow('same event twice', `http://127.0.0.1:${endpoint.port}/hook`, { alsoCreatePaper: true });
      const first = await post(whToken, { name: 'dup' }, 'dup-1');
      const second = await post(whToken, { name: 'dup' }, 'dup-1');
      expect(first.status).toBe(202);
      expect(second.status).toBe(200);
      expect(second.body.status).toBe('duplicate');

      await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');
      await sleep(150);
      await h.services.automationEngine.tick();

      const runs = await runOf(id);
      expect(runs.length).toBe(1);
      expect(await papersNamed('auto same event twice dup')).toBe(1);
      expect(endpoint.requests.length).toBe(1);
    } finally {
      await endpoint.close();
    }
  }, 60_000);
});

describe('the process dying mid-run', () => {
  it('resumes on a fresh engine at the step it had not finished, and repeats nothing', async () => {
    const probe = await receiver((_req, res) => res.end('probe'));
    const port = probe.port;
    await probe.close();

    const { id, whToken } = await webhookWorkflow('killed mid run', `http://127.0.0.1:${port}/hook`, { alsoCreatePaper: true });
    expect((await post(whToken, { name: 'crash' }, 'crash-1')).status).toBe(202);

    // The run gets as far as the paper, then its call fails and schedules a retry.
    await pumpUntil(h.services.automationEngine, async () => {
      const runs = await runOf(id);
      if (runs.length === 0) return false;
      const steps = await stepsOf(runs[0]!.id);
      return steps.some((s) => s.node_id === 'w' && s.status === 'failed');
    }, 20, 40);
    const run = (await runOf(id))[0]!;
    const steps = await stepsOf(run.id);
    const created = steps.find((s) => s.node_id === 'c')!;
    const called = steps.find((s) => s.node_id === 'w')!;
    expect(created.status).toBe('succeeded');
    expect(called.status).toBe('failed');

    // What a process that stops while holding a step leaves behind: the row, still claimed, its lease expired.
    await h.pool.query(
      `UPDATE automation_steps SET status = 'running', attempt = attempt + 1, locked_until = now() - interval '5 seconds' WHERE id = $1`,
      [called.id],
    );

    const endpoint = await receiver((_req, res) => res.end('ok'), port);
    try {
      // A different engine on a different pool: nothing carried in memory from the first one.
      const pool2 = createPool(h.services.config.databaseUrl);
      const services2 = composeServices(pool2, h.services.config);
      try {
        await pumpUntil(services2.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');
      } finally {
        await pool2.end();
      }

      const after = await stepsOf(run.id);
      const createdAfter = after.find((s) => s.node_id === 'c')!;
      expect(createdAfter.status).toBe('succeeded');
      expect(createdAfter.attempt).toBe(1);
      // The paper was not raised a second time by the resumed run.
      expect(await papersNamed('auto killed mid run crash')).toBe(1);
      expect(endpoint.requests.length).toBe(1);
      const recovered = await h.pool.query(`SELECT reason_code FROM automation_steps WHERE id = $1`, [called.id]);
      expect(recovered.rows[0]!.reason_code).toBeNull();
    } finally {
      await endpoint.close();
    }
  }, 90_000);
});

describe('a workflow edited while a run is in flight', () => {
  it('finishes the run on the version it started on', async () => {
    const id = await newWorkflow('edited in flight');
    const first = await save(
      id,
      [
        node('t', 'trigger', { type: 'webhook' }),
        node('a', 'action', {
          action: 'create_paper',
          typeCode: 'CDV',
          siteFrom: 'fixed',
          siteId: h.sites.F1,
          creatorFrom: 'acting_account',
          summary: 'v1 first {{event.name}}',
          amount: '10.00',
          currency: 'EGP',
          values: { payee: 'first', paymentMethod: 'cash', purpose: 'v1' },
        }),
        node('w', 'wait', { kind: 'duration', seconds: 3600 }),
        node('b', 'action', {
          action: 'create_paper',
          typeCode: 'CDV',
          siteFrom: 'fixed',
          siteId: h.sites.F1,
          creatorFrom: 'acting_account',
          summary: 'v1 second {{event.name}}',
          amount: '10.00',
          currency: 'EGP',
          values: { payee: 'second', paymentMethod: 'cash', purpose: 'v1' },
        }),
        node('e', 'end', {}),
      ],
      [edge('t', 'a'), edge('a', 'w'), edge('w', 'b'), edge('b', 'e')],
    );
    expect(first.issues).toEqual([]);
    const publishedV1 = await publish(id);
    const whToken = await webhookToken(id);
    expect((await post(whToken, { name: 'edit' }, 'edit-1')).status).toBe(202);

    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'waiting');

    // The workflow is edited and published while the run sits on its wait.
    const second = await save(
      id,
      [
        node('t', 'trigger', { type: 'webhook' }),
        node('a', 'action', {
          action: 'create_paper',
          typeCode: 'CDV',
          siteFrom: 'fixed',
          siteId: h.sites.F1,
          creatorFrom: 'acting_account',
          summary: 'v2 first {{event.name}}',
          amount: '10.00',
          currency: 'EGP',
          values: { payee: 'first', paymentMethod: 'cash', purpose: 'v2' },
        }),
        node('w', 'wait', { kind: 'duration', seconds: 3600 }),
        node('b', 'action', {
          action: 'create_paper',
          typeCode: 'CDV',
          siteFrom: 'fixed',
          siteId: h.sites.F1,
          creatorFrom: 'acting_account',
          summary: 'v2 second {{event.name}}',
          amount: '10.00',
          currency: 'EGP',
          values: { payee: 'second', paymentMethod: 'cash', purpose: 'v2' },
        }),
        node('e', 'end', {}),
      ],
      [edge('t', 'a'), edge('a', 'w'), edge('w', 'b'), edge('b', 'e')],
    );
    expect(second.issues).toEqual([]);
    const publishedV2 = await publish(id);
    expect(publishedV2.versionNo).toBe(publishedV1.versionNo + 1);

    // The wait is over.
    await h.pool.query(
      `UPDATE automation_steps SET wait_until = now() - interval '1 second'
        WHERE node_kind = 'wait'
          AND run_id = (SELECT id FROM automation_runs WHERE workflow_id = $1 ORDER BY created_at DESC LIMIT 1)`,
      [id],
    );
    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

    const run = (await runOf(id))[0]!;
    expect(run.version_id).toBe(publishedV1.versionId);
    expect(await papersNamed('v1 first edit')).toBe(1);
    expect(await papersNamed('v1 second edit')).toBe(1);
    expect(await papersNamed('v2 second edit')).toBe(0);
  }, 90_000);
});

// ---------------------------------------------------------------- the rules around the engine

describe('the rules the engine is held to', () => {
  it('never holds a database transaction open while it is calling out', async () => {
    const seen: number[] = [];
    const endpoint = await receiver(async (_req, res) => {
      const busy = await h.pool.query<{ n: string }>(`SELECT count(*) AS n FROM pg_stat_activity WHERE state = 'idle in transaction' AND datname = current_database()`);
      seen.push(Number(busy.rows[0]?.n ?? 0));
      res.end('ok');
    });
    try {
      const { id, whToken } = await webhookWorkflow('no transaction while calling', `http://127.0.0.1:${endpoint.port}/hook`);
      expect((await post(whToken, { name: 'tx' }, 'tx-1')).status).toBe(202);
      await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');
      expect(seen.length).toBe(1);
      expect(seen[0]).toBe(0);
    } finally {
      await endpoint.close();
    }
  }, 60_000);

  it('refuses to publish a definition that names a document type this installation does not have', async () => {
    const id = await newWorkflow('bad type');
    const saved = await save(
      id,
      [
        node('t', 'trigger', { type: 'webhook' }),
        node('a', 'action', {
          action: 'create_paper',
          typeCode: 'NOT_A_TYPE',
          siteFrom: 'fixed',
          siteId: h.sites.F1,
          creatorFrom: 'acting_account',
          summary: 'x',
          values: {},
        }),
        node('e', 'end', {}),
      ],
      [edge('t', 'a'), edge('a', 'e')],
    );
    expect(saved.issues).toEqual([]);
    const refused = await h.call('POST', `/automation/workflows/${id}/publish`, { token, body: {} });
    expect(refused.status).toBe(422);
    expect(Object.values(refused.body.error.fields as Record<string, string>)).toContain('type_unknown@a');
  }, 30_000);

  it('refuses to publish a definition that names a field the type does not carry', async () => {
    const id = await newWorkflow('bad field');
    await save(
      id,
      [
        node('t', 'trigger', { type: 'webhook' }),
        node('c', 'condition', { condition: { field: 'paper.field.notAField', cmp: 'eq', value: 'x' } }),
        node('a', 'action', {
          action: 'create_paper',
          typeCode: 'CDV',
          siteFrom: 'fixed',
          siteId: h.sites.F1,
          creatorFrom: 'acting_account',
          summary: 'x',
          values: {},
        }),
        node('e', 'end', {}),
      ],
      [edge('t', 'c'), edge('c', 'a', 'true'), edge('c', 'e', 'false'), edge('a', 'e')],
    );
    const refused = await h.call('POST', `/automation/workflows/${id}/publish`, { token, body: {} });
    expect(refused.status).toBe(422);
    expect(Object.values(refused.body.error.fields as Record<string, string>).some((value) => value.startsWith('field_unknown@'))).toBe(true);
  }, 30_000);

  it('stops a step with its own reason when the account it acts as is suspended', async () => {
    const endpoint = await receiver((_req, res) => res.end('ok'));
    try {
      const { id, whToken } = await webhookWorkflow('acting account suspended', `http://127.0.0.1:${endpoint.port}/hook`);
      await h.pool.query(`UPDATE users SET status = 'disabled' WHERE id = $1`, [h.ids['cfo']]);
      try {
        expect((await post(whToken, { name: 'off' }, 'off-1')).status).toBe(202);
        await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed', 20, 40);
        const run = (await runOf(id))[0]!;
        const step = (await stepsOf(run.id))[0]!;
        expect(step.reason_code).toBe('acting_account_unavailable');
        expect(endpoint.requests.length).toBe(0);
      } finally {
        await h.pool.query(`UPDATE users SET status = 'active' WHERE id = $1`, [h.ids['cfo']]);
      }
    } finally {
      await endpoint.close();
    }
  }, 60_000);

  it('wakes only the workflow whose token was called, not every workflow listening for webhooks', async () => {
    const endpoint = await receiver((_req, res) => res.end('ok'));
    try {
      const first = await webhookWorkflow('listener one', `http://127.0.0.1:${endpoint.port}/one`);
      const second = await webhookWorkflow('listener two', `http://127.0.0.1:${endpoint.port}/two`);
      expect((await post(first.whToken, { name: 'for one' }, 'own-1')).status).toBe(202);
      await pumpUntil(h.services.automationEngine, async () => (await runOf(first.id))[0]?.status === 'succeeded', 20, 40);
      expect((await runOf(second.id)).length).toBe(0);
      expect(endpoint.requests.length).toBe(1);
      const filtered = await h.pool.query<{ reason_code: string }>(
        `SELECT reason_code FROM automation_event_deliveries d JOIN automation_workflows w ON w.id = d.workflow_id WHERE w.id = $1 AND d.outcome = 'filtered'`,
        [second.id],
      );
      expect(filtered.rows.map((r) => r.reason_code)).toEqual(['webhook_not_for_this_workflow']);
    } finally {
      await endpoint.close();
    }
  }, 60_000);

  it('records who stopped a run, on which version, and as which account, so the page can say it', async () => {
    const id = await newWorkflow('cancelled while waiting');
    const nodes = [node('t', 'trigger', { type: 'webhook' }), node('w', 'wait', { kind: 'duration', seconds: 3600 }), node('e', 'end', {})];
    expect((await save(id, nodes, [edge('t', 'w'), edge('w', 'e')])).issues).toEqual([]);
    await publish(id);
    const whToken = await webhookToken(id);

    expect((await post(whToken, { name: 'stop me' }, 'cancel-1')).status).toBe(202);
    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'waiting', 20, 40);
    const waiting = (await runOf(id))[0]!;

    const cancelled = await h.call('POST', `/automation/runs/${waiting.id}/cancel`, { token });
    expect(cancelled.status).toBe(204);

    const detail = await h.call('GET', `/automation/runs/${waiting.id}`, { token });
    expect(detail.status).toBe(200);
    const names = await h.pool.query<{ cancelled: string; acting: string }>(
      `SELECT (SELECT full_name FROM users WHERE id = $1) AS cancelled, (SELECT full_name FROM users WHERE id = $2) AS acting`,
      [h.ids['cfo'], h.ids['cfo']],
    );
    expect(detail.body.run.status).toBe('cancelled');
    expect(detail.body.run.reasonCode).toBe('run_cancelled');
    expect(detail.body.run.cancelledBy).toBe(h.ids['cfo']);
    expect(detail.body.cancelledByName).toBe(names.rows[0]!.cancelled);
    expect(detail.body.run.versionNo).toBe(1);
    expect(detail.body.actorName).toBe(names.rows[0]!.acting);
    expect(detail.body.steps.length).toBeGreaterThan(0);
    expect(Array.isArray(detail.body.steps[0].attempts)).toBe(true);
  }, 60_000);

  it('answers an unknown webhook token with a reason code, and refuses a payload over the cap', async () => {
    const unknown = await post('flowauto_totallyunknown', { name: 'x' }, 'unknown-1');
    expect(unknown.status).toBe(404);

    const { id, whToken } = await webhookWorkflow('payload cap', 'http://127.0.0.1:1/hook');
    const huge = { name: 'big', filler: 'x'.repeat(80_000) };
    const refused = await post(whToken, huge, 'big-1');
    expect(refused.status).toBe(422);
    expect(refused.body.error.fields?.payload).toBe('payload_too_large');

    const runs = await runOf(id);
    expect(runs.length).toBe(0);
  }, 60_000);

  it('keeps a fresh installation empty: no workflows, no runs, no events', async () => {
    const other = await startHarness();
    try {
      const cfo = await other.login('cfo');
      const list = await other.call('GET', '/automation/workflows', { token: cfo });
      expect(list.status).toBe(200);
      expect(list.body.items).toEqual([]);
      const runs = await other.call('GET', '/automation/runs', { token: cfo });
      expect(runs.body.items).toEqual([]);
      const counts = await other.pool.query<{ workflows: string; runs: string; events: string }>(
        `SELECT (SELECT count(*) FROM automation_workflows) AS workflows, (SELECT count(*) FROM automation_runs) AS runs, (SELECT count(*) FROM automation_events) AS events`,
      );
      expect(Number(counts.rows[0]!.workflows)).toBe(0);
      expect(Number(counts.rows[0]!.runs)).toBe(0);
      expect(Number(counts.rows[0]!.events)).toBe(0);
    } finally {
      await other.stop();
    }
  }, 240_000);

  it('refuses an account that does not hold the automation capability', async () => {
    const listed = await h.call('GET', '/automation/workflows', { token: employeeToken });
    expect(listed.status).toBe(403);
  }, 30_000);
});
