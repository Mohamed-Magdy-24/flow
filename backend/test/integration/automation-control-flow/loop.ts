import { describe, expect, it } from 'vitest';
import { receiver, newWorkflow, save, node, edge, publish, webhookToken, post, pumpUntil, h, runOf, stepsOf } from './condition.js';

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
      await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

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
    await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed');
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
      await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');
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
            siteId: h.value.sites.F1,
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
      await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

      const paper = await h.value.pool.query<{ amount: string }>("SELECT amount FROM documents WHERE summary = 'amount set by automation setfield'");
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
          siteId: h.value.sites.F1,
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
    await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed');
    const steps = await stepsOf((await runOf(id))[0]!.id);
    expect(steps.find((s) => s.node_id === 's')?.reason_code).toBe('field_unknown');
  }, 90_000);
});
