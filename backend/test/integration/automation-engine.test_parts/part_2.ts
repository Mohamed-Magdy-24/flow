import { describe, expect, it } from 'vitest';
import { composeServices } from '../../../src/composition.js';
import { createPool } from '../../../src/infrastructure/db/pool.js';
import { receiver, webhookWorkflow, post, pumpUntil, h, runOf, stepsOf, papersNamed, newWorkflow, save, node, edge, publish, webhookToken } from './part_0.js';

describe('the process dying mid-run', () => {
  it('resumes on a fresh engine at the step it had not finished, and repeats nothing', async () => {
    const probe = await receiver((_req, res) => res.end('probe'));
    const port = probe.port;
    await probe.close();

    const { id, whToken } = await webhookWorkflow('killed mid run', `http://127.0.0.1:${port}/hook`, { alsoCreatePaper: true });
    expect((await post(whToken, { name: 'crash' }, 'crash-1')).status).toBe(202);

    // The run gets as far as the paper, then its call fails and schedules a retry.
    await pumpUntil(h.value.services.automationEngine, async () => {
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
    await h.value.pool.query(
      `UPDATE automation_steps SET status = 'running', attempt = attempt + 1, locked_until = now() - interval '5 seconds' WHERE id = $1`,
      [called.id],
    );

    const endpoint = await receiver((_req, res) => res.end('ok'), port);
    try {
      // A different engine on a different pool: nothing carried in memory from the first one.
      const pool2 = createPool(h.value.services.config.databaseUrl);
      const services2 = composeServices(pool2, h.value.services.config);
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
      const recovered = await h.value.pool.query(`SELECT reason_code FROM automation_steps WHERE id = $1`, [called.id]);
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
          siteId: h.value.sites.F1,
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
          siteId: h.value.sites.F1,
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

    await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'waiting');

    // The workflow is edited and published while the run sits on its wait.
    const second = await save(
      id,
      [
        node('t', 'trigger', { type: 'webhook' }),
        node('a', 'action', {
          action: 'create_paper',
          typeCode: 'CDV',
          siteFrom: 'fixed',
          siteId: h.value.sites.F1,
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
          siteId: h.value.sites.F1,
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
    await h.value.pool.query(
      `UPDATE automation_steps SET wait_until = now() - interval '1 second'
        WHERE node_kind = 'wait'
          AND run_id = (SELECT id FROM automation_runs WHERE workflow_id = $1 ORDER BY created_at DESC LIMIT 1)`,
      [id],
    );
    await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

    const run = (await runOf(id))[0]!;
    expect(run.version_id).toBe(publishedV1.versionId);
    expect(await papersNamed('v1 first edit')).toBe(1);
    expect(await papersNamed('v1 second edit')).toBe(1);
    expect(await papersNamed('v2 second edit')).toBe(0);
  }, 90_000);
});
