import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';
import type { AutomationEngine } from '../../src/application/automation-engine.js';

/**
 * What a workflow may write, and what it may not.
 *
 * An automation is the system moving the paper, not a person with a role: the acting account's
 * permissions do not decide whether a field may be written. What genuinely cannot change is the
 * content of a closed paper - approved, paid or cancelled - or of a revision that has been signed,
 * because the mark is on the words that were there. And a rule that forbids a field still forbids it.
 *
 * This file exists because the first version of that guard asked a person's question and refused the
 * one case a workflow exists for: a workflow on paper_submitted always sees its paper in review.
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

const stepsOf = async (runId: string) =>
  (await h.pool.query<{ node_id: string; status: string; reason_code: string | null; error: string | null }>(
    'SELECT node_id, status, reason_code, error FROM automation_steps WHERE run_id = $1 ORDER BY seq',
    [runId],
  )).rows;

async function pumpUntil(engine: AutomationEngine, check: () => Promise<boolean>, rounds = 60, gap = 60): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await engine.tick();
    if (await check()) return;
    await sleep(gap);
  }
  throw new Error('the engine did not reach the expected state in time');
}

const raisedPaper = (summary: string, submit: boolean) => ({
  action: 'create_paper',
  typeCode: 'CDV',
  siteFrom: 'fixed',
  siteId: h.sites.F1,
  creatorFrom: 'fixed',
  creatorId: h.ids['employee'],
  summary,
  amount: '10.00',
  currency: 'EGP',
  values: { payee: 'automation', paymentMethod: 'cash', purpose: 'automation' },
  submit,
});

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
    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

    const written = await h.pool.query<{ amount: string }>("SELECT amount FROM documents WHERE summary = 'field write written'");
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

    const employee = await h.login('employee');
    const created = await h.call('POST', '/documents', {
      token: employee,
      body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'submitted for the workflow', amount: '10.00', currency: 'EGP', payload: { payee: 'x', paymentMethod: 'cash', purpose: 'before' } },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const docId = created.body.id as string;
    const d = await h.call('GET', `/documents/${docId}`, { token: employee });
    const submitted = await h.call('POST', `/documents/${docId}/submit`, { token: employee, body: { version: d.body.version } });
    expect(submitted.status, JSON.stringify(submitted.body)).toBe(204);

    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');
    const after = await h.call('GET', `/documents/${docId}`, { token: employee });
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

    const employee = await h.login('employee');
    const created = await h.call('POST', '/documents', {
      token: employee,
      body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'cancelled then rewritten', amount: '10.00', currency: 'EGP', payload: { payee: 'x', paymentMethod: 'cash', purpose: 'original' } },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const docId = created.body.id as string;
    const first = await h.call('GET', `/documents/${docId}`, { token: employee });
    expect((await h.call('POST', `/documents/${docId}/submit`, { token: employee, body: { version: first.body.version } })).status).toBe(204);
    const inReview = await h.call('GET', `/documents/${docId}`, { token: employee });
    const cfo = await h.login('cfo');
    const cancelled = await h.call('POST', `/documents/${docId}/cancel`, { token: cfo, body: { version: inReview.body.version, reason: 'no longer needed' } });
    expect(cancelled.status, JSON.stringify(cancelled.body)).toBe(204);

    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed');
    const run = (await runOf(id))[0]!;
    const step = (await stepsOf(run.id)).find((s) => s.node_id === 'f')!;
    expect(step.status).toBe('dead');
    expect(step.reason_code).toBe('field_not_writable_in_state');
    const untouched = await h.call('GET', `/documents/${docId}`, { token: employee });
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

    const employee = await h.login('employee');
    const created = await h.call('POST', '/documents', {
      token: employee,
      body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'amount under review', amount: '10.00', currency: 'EGP', payload: { payee: 'x', paymentMethod: 'cash', purpose: 'keep' } },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const docId = created.body.id as string;
    const d = await h.call('GET', `/documents/${docId}`, { token: employee });
    expect((await h.call('POST', `/documents/${docId}/submit`, { token: employee, body: { version: d.body.version } })).status).toBe(204);

    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed');
    const run = (await runOf(id))[0]!;
    const step = (await stepsOf(run.id)).find((s) => s.node_id === 'f')!;
    expect(step.status).toBe('dead');
    expect(step.reason_code).toBe('field_not_writable_in_state');
    expect(step.error).toContain('approved on');

    const untouched = await h.call('GET', `/documents/${docId}`, { token: employee });
    expect(String(untouched.body.amount)).toBe('10.00');
  }, 120_000);
  it('protects only the declared fields and keeps the selection on existing papers', async () => {
    const keys = ['purpose', 'note'];
    const type = {
      nameEn: 'Approval field proof', nameAr: 'اختبار حقول الاعتماد', creatorRoles: ['standard_user'],
      enabled: true, amountRequired: false, minAttachments: 0, terminalState: 'APPROVED', approvalFields: ['purpose'],
      fields: keys.map((key) => ({ key, type: 'text', required: false, labelEn: key, labelAr: 'وصف الحقل' })),
      steps: [{ roleCode: 'cfo', resolver: 'fixed_role', actionKind: 'approve' }],
    };
    const added = await h.call('POST', '/admin/document-types', { token, body: { ...type, code: 'AFW' } });
    expect(added.status, JSON.stringify(added.body)).toBe(201);
    const typeId = added.body.id as string;
    const granted = await h.call('PUT', `/access/users/${h.ids.employee}`, { token, body: { typeCodes: ['CDV', 'AFW'], siteIds: [h.sites.F1] } });
    expect(granted.status, JSON.stringify(granted.body)).toBe(204);
    const employee = await h.login('employee');
    const createPaper = async (summary: string) => {
      const result = await h.call('POST', '/documents', { token: employee, body: {
        typeCode: 'AFW', siteId: h.sites.F1, summary, amount: '10.00', currency: 'EGP', payload: { purpose: 'original', note: 'original' },
      } });
      expect(result.status, JSON.stringify(result.body)).toBe(201);
      return result.body as { id: string; version: number };
    };
    const oldPaper = await createPaper('Old selection');
    const edited = await h.call('PUT', `/admin/document-types/${typeId}`, { token, body: { ...type, approvalFields: ['note'] } });
    expect(edited.status, JSON.stringify(edited.body)).toBe(200);
    const newPaper = await createPaper('New selection');

    const start = async (field: string) => {
      const id = await newWorkflow(`write ${field} on AFW`);
      await save(id, [
        node('t', 'trigger', { type: 'paper_submitted', typeCodes: ['AFW'] }),
        node('f', 'action', { action: 'set_field', target: 'trigger_paper', field, value: field === 'amount' ? '12.00' : 'updated' }),
        node('e', 'end', {}),
      ], [edge('t', 'f'), edge('f', 'e')]);
      await publish(id);
      return id;
    };
    const purposeFlow = await start('purpose');
    const amountFlow = await start('amount');
    for (const [paper, expected] of [[oldPaper, 'failed'], [newPaper, 'succeeded']] as const) {
      const submitted = await h.call('POST', `/documents/${paper.id}/submit`, { token: employee, body: { version: paper.version } });
      expect(submitted.status, JSON.stringify(submitted.body)).toBe(204);
      const runFor = async (workflow: string) => (await h.pool.query<{ status: string; reason_code: string | null }>(
        'SELECT status, reason_code FROM automation_runs WHERE workflow_id = $1 AND document_id = $2', [workflow, paper.id],
      )).rows[0];
      await pumpUntil(h.services.automationEngine, async () => (await runFor(purposeFlow))?.status === expected && (await runFor(amountFlow))?.status === 'succeeded');
      if (expected === 'failed') expect((await runFor(purposeFlow))?.reason_code).toBe('field_not_writable_in_state');
      const actual = await h.call('GET', `/documents/${paper.id}`, { token: employee });
      expect(actual.body.status).toBe('IN_REVIEW');
      expect(actual.body.payload.purpose).toBe(expected === 'failed' ? 'original' : 'updated');
      expect(actual.body.amount).toBe('12.00');
    }
  }, 120_000);

});
