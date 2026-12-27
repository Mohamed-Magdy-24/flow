import { describe, expect, it } from 'vitest';
import { receiver, webhookWorkflow, post, pumpUntil, h, runOf, stepsOf, attemptsOf, token, sleep, papersNamed } from './part_0.js';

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
      await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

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

    await h.value.services.automationEngine.tick();
    const run = (await runOf(id))[0]!;
    const firstSteps = await stepsOf(run.id);
    const failed = firstSteps.find((s) => s.node_id === 'w')!;
    expect(failed.status).toBe('failed');
    expect(failed.reason_code).toBe('outbound_network_error');
    const scheduled = await h.value.pool.query<{ next_attempt_at: Date | null }>('SELECT next_attempt_at FROM automation_steps WHERE id = $1', [failed.id]);
    expect(scheduled.rows[0]!.next_attempt_at).not.toBeNull();

    const endpoint = await receiver((_req, res) => res.end('ok'), port);
    try {
      await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');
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
      await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed', 80, 80);

      const run = (await runOf(id))[0]!;
      const dead = (await stepsOf(run.id)).find((s) => s.node_id === 'w')!;
      expect(dead.status).toBe('dead');
      expect(dead.reason_code).toBe('outbound_timeout');
      expect(dead.attempt).toBe(3);
      const attempts = await attemptsOf(dead.id);
      expect(attempts.length).toBe(3);
      expect(attempts.every((a) => a.outcome === 'timeout')).toBe(true);

      // A person can read why: the owner was told, with the reason code and the error.
      const notice = await h.value.pool.query<{ payload: Record<string, unknown> }>(
        `SELECT payload FROM notifications WHERE event = 'automation_run_failed' AND payload->>'runId' = $1`,
        [run.id],
      );
      expect(notice.rows.length).toBe(1);
      expect(notice.rows[0]!.payload['reasonCode']).toBe('outbound_timeout');

      answer = true;
      const replayed = await h.value.call('POST', `/automation/steps/${dead.id}/replay`, { token: token.value });
      expect(replayed.status, JSON.stringify(replayed.body)).toBe(204);
      await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');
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

      await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');
      await sleep(150);
      await h.value.services.automationEngine.tick();

      const runs = await runOf(id);
      expect(runs.length).toBe(1);
      expect(await papersNamed('auto same event twice dup')).toBe(1);
      expect(endpoint.requests.length).toBe(1);
    } finally {
      await endpoint.close();
    }
  }, 60_000);
});
