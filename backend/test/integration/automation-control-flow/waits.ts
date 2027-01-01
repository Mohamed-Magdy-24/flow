import { describe, expect, it } from 'vitest';
import { edge, h, newWorkflow, node, post, publish, pumpUntil, receiver, runOf, save, sleep, stepsOf, token, webhookToken } from './condition.js';

/** A paper type an ordinary user raises, so a submit really enters review instead of passing at once. */
async function reviewType(code: string, fieldKeys: string[] = []): Promise<void> {
  const body = {
    code,
    nameEn: `Wait proof ${code}`,
    nameAr: 'اختبار الانتظار',
    creatorRoles: ['standard_user'],
    enabled: true,
    amountRequired: false,
    minAttachments: 0,
    terminalState: 'APPROVED',
    approvalFields: [],
    fields: fieldKeys.map((key) => ({ key, type: 'text', required: false, labelEn: key, labelAr: 'وصف الحقل' })),
    steps: [{ roleCode: 'cfo', resolver: 'fixed_role', actionKind: 'approve' }],
  };
  const added = await h.value.call('POST', '/admin/document-types', { token: token.value, body });
  expect(added.status, JSON.stringify(added.body)).toBe(201);
  const employee = await h.value.login('employee');
  const me = await h.value.call('GET', '/me', { token: employee });
  const granted = await h.value.call('PUT', `/access/users/${me.body.id}`, {
    token: token.value,
    body: { typeCodes: ['CDV', code], siteIds: [h.value.sites.F1] },
  });
  if (granted.status === 202) {
    const gm = await h.value.login('gm');
    expect((await h.value.call('POST', `/privilege-changes/${granted.body.privilegeChangeRequestId}/approve`, { token: gm, body: {} })).status).toBe(200);
  } else {
    expect(granted.status, JSON.stringify(granted.body)).toBe(204);
  }
}

async function draft(code: string, payload: {[key: string]: unknown} = {}): Promise<{ id: string; version: number; as: string }> {
  const as = await h.value.login('employee');
  const created = await h.value.call('POST', '/documents', {
    token: as,
    body: { typeCode: code, siteId: h.value.sites.F1, summary: 'Waiting paper', amount: '10.00', currency: 'EGP', payload },
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  return { id: created.body.id as string, version: created.body.version as number, as };
}

describe('a wait on a condition', () => {
  it('moves on at once when the condition already holds', async () => {
    const done = await receiver();
    try {
      const id = await newWorkflow('wait already true');
      const saved = await save(id, [
        node('t', 'trigger', { type: 'webhook' }),
        node('w', 'wait', { kind: 'condition', condition: { field: 'event.flag', cmp: 'eq', value: 'go' }, pollSeconds: 2 }),
        node('a', 'action', { action: 'webhook', url: `http://127.0.0.1:${done.port}/go`, method: 'POST', headers: {}, body: '{}' }),
        node('e', 'end', {}),
      ], [edge('t', 'w'), edge('w', 'a'), edge('a', 'e')]);
      expect(saved.issues).toEqual([]);
      await publish(id);
      const whToken = await webhookToken(id);
      expect((await post(whToken, { flag: 'go' }, 'wait-true-1')).status).toBe(202);
      await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');
      expect(done.requests.length).toBe(1);
      const steps = await stepsOf((await runOf(id))[0]!.id);
      expect(steps.find((s) => s.node_id === 'w')?.output).toMatchObject({ conditionMet: true });
    } finally {
      await done.close();
    }
  }, 90_000);

  it('stays waiting while the condition is false and moves on once the paper changes', async () => {
    const done = await receiver();
    try {
      await reviewType('WTB');
      const paper = await draft('WTB');
      const id = await newWorkflow('wait for review');
      const saved = await save(id, [
        node('t', 'trigger', { type: 'webhook' }),
        node('w', 'wait', { kind: 'condition', condition: { field: 'paper.status', cmp: 'eq', value: 'IN_REVIEW' }, pollSeconds: 2 }),
        node('a', 'action', { action: 'webhook', url: `http://127.0.0.1:${done.port}/reviewed`, method: 'POST', headers: {}, body: '{}' }),
        node('e', 'end', {}),
      ], [edge('t', 'w'), edge('w', 'a'), edge('a', 'e')]);
      expect(saved.issues).toEqual([]);
      await publish(id);
      const whToken = await webhookToken(id);
      expect((await post(whToken, { documentId: paper.id }, 'wait-false-1')).status).toBe(202);

      const engine = h.value.services.automationEngine;
      let sawWaiting = false;
      for (let i = 0; i < 6; i += 1) {
        await engine.tick();
        const run = (await runOf(id))[0];
        if (run?.status === 'waiting') {
          const step = (await stepsOf(run.id)).find((s) => s.node_id === 'w');
          expect(step?.status).toBe('pending');
          expect(step?.output).toMatchObject({ conditionMet: false });
          sawWaiting = true;
        }
        if (sawWaiting) break;
        await sleep(50);
      }
      expect(sawWaiting, 'the run should be parked on the condition').toBe(true);
      expect(done.requests.length).toBe(0);

      const submitted = await h.value.call('POST', `/documents/${paper.id}/submit`, { token: paper.as, body: { version: paper.version } });
      expect(submitted.status, JSON.stringify(submitted.body)).toBe(204);
      await pumpUntil(engine, async () => (await runOf(id))[0]?.status === 'succeeded', 90, 100);
      expect(done.requests.length).toBe(1);
      const steps = await stepsOf((await runOf(id))[0]!.id);
      expect(steps.find((s) => s.node_id === 'w')?.output).toMatchObject({ conditionMet: true });
    } finally {
      await done.close();
    }
  }, 120_000);

  it('fails at once, naming the cause, when the run has no paper to look at', async () => {
    const id = await newWorkflow('wait without a paper');
    const saved = await save(id, [
      node('t', 'trigger', { type: 'webhook' }),
      node('w', 'wait', { kind: 'condition', condition: { field: 'paper.status', cmp: 'eq', value: 'IN_REVIEW' }, pollSeconds: 2 }),
      node('e', 'end', {}),
    ], [edge('t', 'w'), edge('w', 'e')]);
    expect(saved.issues).toEqual([]);
    await publish(id);
    const whToken = await webhookToken(id);
    expect((await post(whToken, { note: 'no paper here' }, 'wait-nopaper-1')).status).toBe(202);
    await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed');
    const run = (await runOf(id))[0]!;
    expect(run.reason_code).toBe('paper_not_found');
    const step = (await stepsOf(run.id)).find((s) => s.node_id === 'w');
    expect(step?.status).toBe('dead');
    const error = (await h.value.pool.query<{ error: string | null }>('SELECT error FROM automation_steps WHERE run_id = $1 AND node_id = $2', [run.id, 'w'])).rows[0];
    expect(error?.error ?? '').toContain('this run has no paper');
  }, 90_000);

  it('keeps waiting on a field the type declares but has not filled, and moves on when it is filled', async () => {
    const done = await receiver();
    try {
      await reviewType('WTC', ['purpose']);
      const paper = await draft('WTC', { purpose: '' });
      const id = await newWorkflow('wait for a field value');
      const saved = await save(id, [
        node('t', 'trigger', { type: 'webhook' }),
        node('w', 'wait', { kind: 'condition', condition: { field: 'paper.field.purpose', cmp: 'eq', value: 'ready' }, pollSeconds: 2 }),
        node('a', 'action', { action: 'webhook', url: `http://127.0.0.1:${done.port}/filled`, method: 'POST', headers: {}, body: '{}' }),
        node('e', 'end', {}),
      ], [edge('t', 'w'), edge('w', 'a'), edge('a', 'e')]);
      expect(saved.issues).toEqual([]);
      await publish(id);
      const whToken = await webhookToken(id);
      expect((await post(whToken, { documentId: paper.id }, 'wait-field-1')).status).toBe(202);

      const engine = h.value.services.automationEngine;
      let parked = false;
      for (let i = 0; i < 6 && !parked; i += 1) {
        await engine.tick();
        const run = (await runOf(id))[0];
        if (run?.status === 'waiting') parked = true;
        else await sleep(50);
      }
      expect(parked, 'a declared but empty field must keep waiting, not fail').toBe(true);
      expect(done.requests.length).toBe(0);

      const filled = await h.value.call('PATCH', `/documents/${paper.id}`, { token: paper.as, body: { version: paper.version, summary: 'Waiting paper', payload: { purpose: 'ready' } } });
      expect(filled.status, JSON.stringify(filled.body)).toBe(204);
      await pumpUntil(engine, async () => (await runOf(id))[0]?.status === 'succeeded', 90, 100);
      expect(done.requests.length).toBe(1);
    } finally {
      await done.close();
    }
  }, 120_000);

  it('fails at once when the condition names a field the paper type does not declare', async () => {
    await reviewType('WTD');
    const paper = await draft('WTD');
    const id = await newWorkflow('wait for a field no type has');
    const saved = await save(id, [
      node('t', 'trigger', { type: 'webhook' }),
      node('w', 'wait', { kind: 'condition', condition: { field: 'paper.field.navision_code', cmp: 'notEmpty' }, pollSeconds: 2 }),
      node('e', 'end', {}),
    ], [edge('t', 'w'), edge('w', 'e')]);
    expect(saved.issues).toEqual([]);
    await publish(id);
    const whToken = await webhookToken(id);
    expect((await post(whToken, { documentId: paper.id }, 'wait-field-missing-1')).status).toBe(202);
    await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed');
    const run = (await runOf(id))[0]!;
    expect(run.reason_code).toBe('field_unknown');
    const error = (await h.value.pool.query<{ error: string | null }>('SELECT error FROM automation_steps WHERE run_id = $1 AND node_id = $2', [run.id, 'w'])).rows[0];
    expect(error?.error ?? '').toContain('declares no field navision_code');
  }, 90_000);
});
