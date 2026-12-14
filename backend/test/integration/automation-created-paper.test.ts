import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';
import type { AutomationEngine } from '../../src/application/automation-engine.js';

/**
 * Two behaviours around the paper a run raises: sending it on when the installation cannot route it
 * (refused, named, and no draft left behind), and telling the person who created it.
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

const paper = (summary: string, submit: boolean) => ({
  action: 'create_paper',
  typeCode: 'CDV',
  siteFrom: 'fixed',
  siteId: h.sites.F1,
  creatorFrom: 'acting_account',
  summary,
  amount: '10.00',
  currency: 'EGP',
  values: { payee: 'automation', paymentMethod: 'cash', purpose: 'automation' },
  submit,
});

describe('sending a raised paper on when the installation cannot route it', () => {
  it('refuses the send, names the cause, and keeps the paper it raised', async () => {
    const id = await newWorkflow('submit with nobody to route to');
    const saved = await save(
      id,
      [node('t', 'trigger', { type: 'webhook' }), node('c', 'action', paper('refused submit {{event.name}}', true)), node('e', 'end', {})],
      [edge('t', 'c'), edge('c', 'e')],
    );
    expect(saved.issues).toEqual([]);
    await publish(id);
    const whToken = await webhookToken(id);
    expect((await post(whToken, { name: 'refused' }, 'refused-1')).status).toBe(202);
    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed');

    const run = (await runOf(id))[0]!;
    expect(run.reason_code).toBe('paper_submit_refused');
    const step = (await stepsOf(run.id)).find((s) => s.node_id === 'c')!;
    expect(step.status).toBe('dead');
    expect(step.reason_code).toBe('paper_submit_refused');
    // The message says what is missing and who can fix it, not just "refused".
    expect(step.error ?? '').toContain('department manager');

    // The successful half stays visible: exactly one DRAFT, not deleted to keep the run tidy.
    const leftover = await h.pool.query<{ n: string; id: string; status: string; number: string }>(
      "SELECT count(*) OVER () AS n, id, status, number FROM documents WHERE summary = 'refused submit refused'",
    );
    expect(String(leftover.rows[0]?.n)).toBe('1');
    expect(leftover.rows[0]!.status).toBe('DRAFT');
    const raisedId = leftover.rows[0]!.id;

    // And a human is told: the reason, the fix and the paper's number, on that paper.
    const told = await h.pool.query<{ user_id: string; payload: Record<string, unknown> }>(
      "SELECT user_id, payload FROM notifications WHERE document_id = $1 AND event = 'automation_run_failed'",
      [raisedId],
    );
    expect(told.rows.length).toBeGreaterThan(0);
    const payload = told.rows[0]!.payload;
    expect(payload.reasonCode).toBe('paper_submit_refused');
    expect(String(payload.detail)).toContain('department manager');
    expect(payload.paperId).toBe(raisedId);
    // A draft may not carry a number yet; when it does, the notice carries it.
    if (leftover.rows[0]!.number) expect(payload.paperNumber).toBe(leftover.rows[0]!.number);
  }, 90_000);
});

describe('telling the person who created the paper the run raised', () => {
  it('notifies the creator of the created paper, on that paper', async () => {
    const id = await newWorkflow('notify the creator of the raised paper');
    const saved = await save(
      id,
      [
        node('t', 'trigger', { type: 'webhook' }),
        node('c', 'action', paper('raised then notified {{event.name}}', false)),
        node('n', 'action', {
          action: 'notify',
          audience: 'creator',
          subjectEn: 'Your paper was raised',
          subjectAr: 'رُفع مستندك',
          bodyEn: 'Paper {{event.name}} was raised by automation.',
          bodyAr: 'رفعت الأتمتة المستند {{event.name}}.',
        }),
        node('e', 'end', {}),
      ],
      [edge('t', 'c'), edge('c', 'n'), edge('n', 'e')],
    );
    expect(saved.issues).toEqual([]);
    await publish(id);
    const whToken = await webhookToken(id);
    expect((await post(whToken, { name: 'creator' }, 'creator-1')).status).toBe(202);
    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

    const raised = await h.pool.query<{ id: string; creator_id: string }>("SELECT id, creator_id FROM documents WHERE summary = 'raised then notified creator'");
    expect(raised.rows.length).toBe(1);
    const paperId = raised.rows[0]!.id;
    const creatorId = raised.rows[0]!.creator_id;
    expect(creatorId).toBeTruthy();

    const told = await h.pool.query<{ user_id: string }>("SELECT user_id FROM notifications WHERE document_id = $1 AND event = 'automation_notify'", [paperId]);
    expect(told.rows.length).toBeGreaterThan(0);
    // The notification lands on the person who created the paper, and on that paper.
    expect(told.rows.map((r) => r.user_id)).toContain(creatorId);
  }, 90_000);
});

describe('the run a paper came from, seen from that paper', () => {
  it('lets the paper be read with the run it came from, and refuses everyone else', async () => {
    const id = await newWorkflow('a run the paper can show');
    const saved = await save(
      id,
      [node('t', 'trigger', { type: 'webhook' }), node('c', 'action', paper('shows its run {{event.name}}', false)), node('e', 'end', {})],
      [edge('t', 'c'), edge('c', 'e')],
    );
    expect(saved.issues).toEqual([]);
    await publish(id);
    const whToken = await webhookToken(id);
    expect((await post(whToken, { name: 'shown' }, 'shown-1')).status).toBe(202);
    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

    const run = (await runOf(id))[0]!;
    const raised = await h.pool.query<{ id: string }>("SELECT id FROM documents WHERE summary = 'shows its run shown'");
    expect(raised.rows.length).toBe(1);
    const paperId = raised.rows[0]!.id;

    // The creator of the paper (the account the workflow acts as, here) can read the run.
    const mine = await h.call('GET', `/automation/runs/${run.id}/paper`, { token });
    expect(mine.status, JSON.stringify(mine.body)).toBe(200);
    expect(mine.body.paper.id).toBe(paperId);
    expect(mine.body.status).toBe('succeeded');
    expect(Array.isArray(mine.body.steps)).toBe(true);
    // The view is the run and the paper, never the workflow's definition or its grants.
    expect(JSON.stringify(mine.body)).not.toContain('definition');
    expect(JSON.stringify(mine.body)).not.toContain('actingUserId');

    // Someone who cannot open that paper gets the same answer as a paper that does not exist.
    const strangerToken = await h.login('factorymanager2');
    const stranger = await h.call('GET', `/automation/runs/${run.id}/paper`, { token: strangerToken });
    expect(stranger.status).toBe(404);
  }, 120_000);
});

describe('a workflow writing a field of a paper', () => {
  it('is refused on a paper this account may not write in, the way a person would be', async () => {
    const id = await newWorkflow('set a field on a paper in review');
    // Raised for somebody else and left as a draft: the acting account is neither its creator nor an
    // account that may write in it, which is exactly the position a person would be in.
    const raised = { ...paper('field write {{event.name}}', false), creatorFrom: 'fixed', creatorId: h.ids['employee'] };
    const saved = await save(
      id,
      [
        node('t', 'trigger', { type: 'webhook' }),
        node('c', 'action', raised),
        node('f', 'action', { action: 'set_field', target: 'created_paper', field: 'amount', value: '99.00' }),
        node('e', 'end', {}),
      ],
      [edge('t', 'c'), edge('c', 'f'), edge('f', 'e')],
    );
    expect(saved.issues).toEqual([]);
    await publish(id);
    const whToken = await webhookToken(id);
    expect((await post(whToken, { name: 'guarded' }, 'guarded-1')).status).toBe(202);
    await pumpUntil(h.services.automationEngine, async () => (await runOf(id))[0]?.status === 'failed');

    const run = (await runOf(id))[0]!;
    const step = (await stepsOf(run.id)).find((s) => s.node_id === 'f')!;
    expect(step.status).toBe('dead');
    expect(step.reason_code).toBe('field_not_writable_in_state');

    // The amount the approver read is untouched.
    const written = await h.pool.query<{ amount: string }>("SELECT amount FROM documents WHERE summary = 'field write guarded'");
    expect(written.rows[0]!.amount).toBe('10.00');
  }, 120_000);
});
