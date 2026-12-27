import { describe, expect, it } from 'vitest';
import { receiver, h, webhookWorkflow, post, pumpUntil, runOf, newWorkflow, save, node, edge, token, stepsOf, publish, webhookToken } from './part_0.js';

describe('the rules the engine is held to', () => {
it('never holds a database transaction open while it is calling out', async () => {
    const seen: number[] = [];
    const endpoint = await receiver(async (_req, res) => {
      const busy = await h.value.pool.query<{ n: string }>(`SELECT count(*) AS n FROM pg_stat_activity WHERE state = 'idle in transaction' AND datname = current_database()`);
      seen.push(Number(busy.rows[0]?.n ?? 0));
      res.end('ok');
    });
    try {
      const { id, whToken } = await webhookWorkflow('no transaction while calling', `http://127.0.0.1:${endpoint.port}/hook`);
      expect((await post(whToken, { name: 'tx' }, 'tx-1')).status).toBe(202);
      await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');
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
          siteId: h.value.sites.F1,
          creatorFrom: 'acting_account',
          summary: 'x',
          values: {},
        }),
        node('e', 'end', {}),
      ],
      [edge('t', 'a'), edge('a', 'e')],
    );
    expect(saved.issues).toEqual([]);
    const refused = await h.value.call('POST', `/automation/workflows/${id}/publish`, { token: token.value, body: {} });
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
          siteId: h.value.sites.F1,
          creatorFrom: 'acting_account',
          summary: 'x',
          values: {},
        }),
        node('e', 'end', {}),
      ],
      [edge('t', 'c'), edge('c', 'a', 'true'), edge('c', 'e', 'false'), edge('a', 'e')],
    );
    const refused = await h.value.call('POST', `/automation/workflows/${id}/publish`, { token: token.value, body: {} });
    expect(refused.status).toBe(422);
    expect(Object.values(refused.body.error.fields as Record<string, string>).some((value) => value.startsWith('field_unknown@'))).toBe(true);
  }, 30_000);
it('stops a step with its own reason when the account it acts as is suspended', async () => {
    const endpoint = await receiver((_req, res) => res.end('ok'));
    try {
      const { id, whToken } = await webhookWorkflow('acting account suspended', `http://127.0.0.1:${endpoint.port}/hook`);
      await h.value.pool.query(`UPDATE users SET status = 'disabled' WHERE id = $1`, [h.value.ids['cfo']]);
      try {
        expect((await post(whToken, { name: 'off' }, 'off-1')).status).toBe(202);
        await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed', 20, 40);
        const run = (await runOf(id))[0]!;
        const step = (await stepsOf(run.id))[0]!;
        expect(step.reason_code).toBe('acting_account_unavailable');
        expect(endpoint.requests.length).toBe(0);
      } finally {
        await h.value.pool.query(`UPDATE users SET status = 'active' WHERE id = $1`, [h.value.ids['cfo']]);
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
      await pumpUntil(h.value.services.automationEngine, async () => (await runOf(first.id))[0]?.status === 'succeeded', 20, 40);
      expect((await runOf(second.id)).length).toBe(0);
      expect(endpoint.requests.length).toBe(1);
      const filtered = await h.value.pool.query<{ reason_code: string }>(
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
    await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'waiting', 20, 40);
    const waiting = (await runOf(id))[0]!;

    const cancelled = await h.value.call('POST', `/automation/runs/${waiting.id}/cancel`, { token: token.value });
    expect(cancelled.status).toBe(204);

    const detail = await h.value.call('GET', `/automation/runs/${waiting.id}`, { token: token.value });
    expect(detail.status).toBe(200);
    const names = await h.value.pool.query<{ cancelled: string; acting: string }>(
      `SELECT (SELECT full_name FROM users WHERE id = $1) AS cancelled, (SELECT full_name FROM users WHERE id = $2) AS acting`,
      [h.value.ids['cfo'], h.value.ids['cfo']],
    );
    expect(detail.body.run.status).toBe('cancelled');
    expect(detail.body.run.reasonCode).toBe('run_cancelled');
    expect(detail.body.run.cancelledBy).toBe(h.value.ids['cfo']);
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
});
