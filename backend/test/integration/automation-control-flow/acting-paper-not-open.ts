import { describe, expect, it } from 'vitest';
import { node, h, newWorkflow, save, edge, publish, webhookToken, post, pumpUntil, runOf, stepsOf, receiver, token } from './condition.js';

describe('acting on a paper that is not open', () => {
  const createdPaper = (summary: string) =>
    node('c', 'action', {
      action: 'create_paper',
      typeCode: 'CDV',
      siteFrom: 'fixed',
      siteId: h.value.sites.F1,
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
        { ...createdPaper('decide a draft {{event.name}}'), config: { ...createdPaper('decide a draft {{event.name}}').config, creatorFrom: 'fixed', creatorId: h.value.ids['employee'] } },
        node('d', 'action', { action: 'decide', target: 'created_paper', decision: 'approve' }),
        node('e', 'end', {}),
      ],
      [edge('t', 'c'), edge('c', 'd'), edge('d', 'e')],
    );
    await publish(id);
    const whToken = await webhookToken(id);
    expect((await post(whToken, { name: 'draft' }, 'decide-1')).status).toBe(202);
    await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed');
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
    await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed');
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
      await h.value.services.automationEngine.tick();
      const waiting = (await runOf(id))[0]!;
      expect(waiting.status).toBe('waiting');

      const cancelled = await h.value.call('POST', `/automation/runs/${waiting.id}/cancel`, { token: token.value, body: {} });
      expect([200, 204]).toContain(cancelled.status);

      await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'cancelled');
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
