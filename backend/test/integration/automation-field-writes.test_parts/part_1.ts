import { describe, expect, it } from 'vitest';
import { newWorkflow, save, node, raisedPaper, edge, publish, webhookToken, post, pumpUntil, h, runOf, stepsOf } from './part_0.js';

describe('what a workflow may write to a paper', () => {
it('writes an ordinary field on a draft it raised for somebody else', async () => {
    const id = await newWorkflow('set a field on a paper it raised');
    const saved = await save(
      id,
      [
        node('t', 'trigger', { type: 'webhook' }),
        node('c', 'action', raisedPaper('field write {{event.name}}', false)),
        node('f', 'action', { action: 'set_field', target: 'created_paper', field: 'amount', value: '99.00' }),
        node('e', 'end', {}),
      ],
      [edge('t', 'c'), edge('c', 'f'), edge('f', 'e')],
    );
    expect(saved.issues).toEqual([]);
    await publish(id);
    const whToken = await webhookToken(id);
    expect((await post(whToken, { name: 'written' }, 'written-1')).status).toBe(202);
    await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

    const written = await h.value.pool.query<{ amount: string }>("SELECT amount FROM documents WHERE summary = 'field write written'");
    expect(written.rows[0]!.amount).toBe('99.00');
  }, 120_000);
it('writes an ordinary field on the paper a paper_submitted trigger brought it, while that paper is in review', async () => {
    // The audit's A1: the paper is always IN_REVIEW when this trigger runs, so refusing every in-review
    // write refused the one case a workflow exists for.
    const id = await newWorkflow('set a field on the submitted paper');
    const saved = await save(
      id,
      [
        node('t', 'trigger', { type: 'paper_submitted' }),
        node('f', 'action', { action: 'set_field', target: 'trigger_paper', field: 'purpose', value: 'checked by the workflow' }),
        node('e', 'end', {}),
      ],
      [edge('t', 'f'), edge('f', 'e')],
    );
    expect(saved.issues).toEqual([]);
    await publish(id);

    const employee = await h.value.login('employee');
    const created = await h.value.call('POST', '/documents', {
      token: employee,
      body: { typeCode: 'CDV', siteId: h.value.sites.F1, summary: 'submitted for the workflow', amount: '10.00', currency: 'EGP', payload: { payee: 'x', paymentMethod: 'cash', purpose: 'before' } },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const docId = created.body.id as string;
    const d = await h.value.call('GET', `/documents/${docId}`, { token: employee });
    const submitted = await h.value.call('POST', `/documents/${docId}/submit`, { token: employee, body: { version: d.body.version } });
    expect(submitted.status, JSON.stringify(submitted.body)).toBe(204);

    await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');
    const after = await h.value.call('GET', `/documents/${docId}`, { token: employee });
    expect(after.body.status).toBe('IN_REVIEW');
    expect((after.body.payload as Record<string, unknown>).purpose).toBe('checked by the workflow');
  }, 120_000);
it('refuses a field on a closed paper, and says the state is why', async () => {
    const id = await newWorkflow('set a field on a cancelled paper');
    const saved = await save(
      id,
      [
        node('t', 'trigger', { type: 'paper_status', statuses: ['CANCELLED'] }),
        node('f', 'action', { action: 'set_field', target: 'trigger_paper', field: 'purpose', value: 'after the fact' }),
        node('e', 'end', {}),
      ],
      [edge('t', 'f'), edge('f', 'e')],
    );
    expect(saved.issues).toEqual([]);
    await publish(id);

    const employee = await h.value.login('employee');
    const created = await h.value.call('POST', '/documents', {
      token: employee,
      body: { typeCode: 'CDV', siteId: h.value.sites.F1, summary: 'cancelled then rewritten', amount: '10.00', currency: 'EGP', payload: { payee: 'x', paymentMethod: 'cash', purpose: 'original' } },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const docId = created.body.id as string;
    const first = await h.value.call('GET', `/documents/${docId}`, { token: employee });
    expect((await h.value.call('POST', `/documents/${docId}/submit`, { token: employee, body: { version: first.body.version } })).status).toBe(204);
    const inReview = await h.value.call('GET', `/documents/${docId}`, { token: employee });
    const cfo = await h.value.login('cfo');
    const cancelled = await h.value.call('POST', `/documents/${docId}/cancel`, { token: cfo, body: { version: inReview.body.version, reason: 'no longer needed' } });
    expect(cancelled.status, JSON.stringify(cancelled.body)).toBe(204);

    await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed');
    const run = (await runOf(id))[0]!;
    const step = (await stepsOf(run.id)).find((s) => s.node_id === 'f')!;
    expect(step.status).toBe('dead');
    expect(step.reason_code).toBe('field_not_writable_in_state');
    const untouched = await h.value.call('GET', `/documents/${docId}`, { token: employee });
    expect(untouched.body.status).toBe('CANCELLED');
    expect((untouched.body.payload as Record<string, unknown>).purpose).toBe('original');
  }, 180_000);
it('refuses the amount on a paper that has left draft, so nobody approves a number they did not read', async () => {
    // The original DEFECT-3: an automation could change the amount while the paper sat at the CFO's
    // stage. That stays refused; what changed in #144 is that an ordinary field is not caught by it.
    const id = await newWorkflow('set the amount of a submitted paper');
    const saved = await save(
      id,
      [
        node('t', 'trigger', { type: 'paper_submitted' }),
        node('f', 'action', { action: 'set_field', target: 'trigger_paper', field: 'amount', value: '999.00' }),
        node('e', 'end', {}),
      ],
      [edge('t', 'f'), edge('f', 'e')],
    );
    expect(saved.issues).toEqual([]);
    await publish(id);

    const employee = await h.value.login('employee');
    const created = await h.value.call('POST', '/documents', {
      token: employee,
      body: { typeCode: 'CDV', siteId: h.value.sites.F1, summary: 'amount under review', amount: '10.00', currency: 'EGP', payload: { payee: 'x', paymentMethod: 'cash', purpose: 'keep' } },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const docId = created.body.id as string;
    const d = await h.value.call('GET', `/documents/${docId}`, { token: employee });
    expect((await h.value.call('POST', `/documents/${docId}/submit`, { token: employee, body: { version: d.body.version } })).status).toBe(204);

    await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed');
    const run = (await runOf(id))[0]!;
    const step = (await stepsOf(run.id)).find((s) => s.node_id === 'f')!;
    expect(step.status).toBe('dead');
    expect(step.reason_code).toBe('field_not_writable_in_state');
    expect(step.error).toContain('approved on');

    const untouched = await h.value.call('GET', `/documents/${docId}`, { token: employee });
    expect(String(untouched.body.amount)).toBe('10.00');
  }, 120_000);
});
