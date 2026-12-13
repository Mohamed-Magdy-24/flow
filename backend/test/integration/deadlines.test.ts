import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};
/** The window the harness runs with, so the test knows the dates it should see. */
const RESUBMIT_HOURS = 72;
const REMIND_HOURS = 12;

beforeAll(async () => {
  h = await startHarness({ RETURN_RESUBMIT_HOURS: String(RESUBMIT_HOURS), RETURN_REMIND_HOURS: String(REMIND_HOURS) });
  for (const key of ['cfo', 'gm', 'employee', 'deptmanager', 'factorymanager', 'accountant', 'accountsadmin']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const stepOf = (roleCode: string, extra: Record<string, unknown> = {}) => ({
  roleCode,
  resolver: roleCode === 'dept_manager' ? 'creator_department_manager' : roleCode === 'factory_manager' ? 'creator_factory_manager' : 'fixed_role',
  actionKind: 'approve',
  ...extra,
});

async function createType(code: string, steps: Record<string, unknown>[]): Promise<string> {
  const r = await h.call('POST', '/admin/document-types', {
    token: tokens.cfo!,
    body: {
      code,
      nameEn: `${code} deadline type`,
      nameAr: `نوع ${code}`,
      creatorRoles: ['standard_user'],
      amountRequired: false,
      minAttachments: 0,
      enabled: true,
      terminalState: 'APPROVED',
      fields: [{ key: 'note', type: 'text', required: true, labelKey: 'custom.note', labelEn: 'Note', labelAr: 'ملاحظة' }],
      steps,
    },
  });
  expect(r.status).toBe(201);
  return r.body.id as string;
}

/** The employee needs an explicit grant for every type before it can create one. */
async function grantEmployee(): Promise<void> {
  const me = await h.call('GET', '/me', { token: tokens.employee! });
  const types = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
  const r = await h.call('PUT', `/access/users/${me.body.id}`, {
    token: tokens.cfo!,
    body: { typeCodes: types.body.items.map((x: { code: string }) => x.code), siteIds: [h.sites.F1] },
  });
  expect(r.status).toBe(204);
}

// A draft is only visible to its writer, so the version every action needs is read as the writer.
const versionOf = async (id: string): Promise<number> => ((await h.call('GET', `/documents/${id}`, { token: tokens.employee! })).body as { version: number }).version;

async function draft(code: string): Promise<string> {
  const d = await h.call('POST', '/documents', { token: tokens.employee!, body: { typeCode: code, siteId: h.sites.F1, summary: 'Deadline check', payload: { note: 'x' } } });
  expect(d.status).toBe(201);
  return d.body.id as string;
}

async function submitted(code: string): Promise<string> {
  const id = await draft(code);
  const r = await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: await versionOf(id) } });
  if (r.status !== 204) throw new Error(`submit ${code}: ${r.status} ${JSON.stringify(r.body)}`);
  return id;
}

const act = async (id: string, as: string, action: string, body: Record<string, unknown> = {}) =>
  h.call('POST', `/documents/${id}/${action}`, { token: tokens[as]!, body: { version: await versionOf(id), ...body } });

const detailAs = async (id: string, as: string) => (await h.call('GET', `/documents/${id}`, { token: tokens[as]! })).body;

/** Deadlines as the database holds them, newest first. */
const deadlinesOf = async (id: string) =>
  (
    await h.pool.query(
      'SELECT revision, kind, step_no, due_at, closed_at, outcome FROM document_deadlines WHERE document_id = $1 ORDER BY set_at',
      [id],
    )
  ).rows as { revision: number; kind: string; step_no: number | null; due_at: Date; closed_at: Date | null; outcome: string | null }[];

const notificationsFor = async (userId: string, event: string, documentId?: string) =>
  (
    await h.pool.query(
      `SELECT payload FROM notifications WHERE user_id = $1 AND event = $2 AND ($3::uuid IS NULL OR document_id = $3) ORDER BY created_at`,
      [userId, event, documentId ?? null],
    )
  ).rows.map((r) => r.payload as Record<string, unknown>);

const hoursBetween = (later: Date, earlier: Date) => Math.round((new Date(later).getTime() - new Date(earlier).getTime()) / 3_600_000);

describe('a return comes back with a deadline', () => {
  it('sets the return deadline from the configured window and tells the writer the date', async () => {
    await createType('DLNA', [stepOf('dept_manager'), stepOf('factory_manager')]);
    await grantEmployee();
    const id = await submitted('DLNA');

    const before = new Date();
    expect((await act(id, 'deptmanager', 'return', { comment: 'The amount needs a second quote' })).status).toBe(204);

    const deadline = (await deadlinesOf(id)).find((r) => r.kind === 'resubmit')!;
    expect(deadline.kind).toBe('resubmit');
    expect(deadline.revision).toBe(1);
    expect(deadline.closed_at).toBeNull();
    expect(hoursBetween(deadline.due_at, before)).toBe(RESUBMIT_HOURS);

    const detail = await detailAs(id, 'employee');
    expect(detail.status).toBe('RETURNED');
    expect(detail.deadline.kind).toBe('resubmit');
    expect(detail.deadline.dueAt).toBe(new Date(deadline.due_at).toISOString());
    expect(detail.deadline.overdue).toBe(false);
    expect(detail.deadline.hoursLeft).toBeGreaterThanOrEqual(RESUBMIT_HOURS - 1);

    const [notice] = await notificationsFor(h.ids.employee!, 'returned', id);
    expect(notice?.dueAt).toBe(new Date(deadline.due_at).toISOString());
  });

  it('gives a relayed return to the accounts admin with the same date, not a fresh one', async () => {
    await createType('DLNB', [stepOf('dept_manager', { returnTo: 'accounts_admin' }), stepOf('factory_manager')]);
    await grantEmployee();
    const id = await submitted('DLNB');
    expect((await act(id, 'deptmanager', 'return', { comment: 'Cost centre is missing on this one' })).status).toBe(204);
    const deadline = (await deadlinesOf(id)).find((r) => r.kind === 'resubmit')!;
    expect((await detailAs(id, 'cfo')).status).toBe('RETURNED_TO_ADMIN');

    expect((await act(id, 'accountsadmin', 'relay')).status).toBe(204);
    const returns = (await deadlinesOf(id)).filter((r) => r.kind === 'resubmit');
    expect(returns).toHaveLength(1);
    expect(new Date(returns[0]!.due_at).toISOString()).toBe(new Date(deadline.due_at).toISOString());
    expect(returns[0]!.closed_at).toBeNull();
    expect((await detailAs(id, 'employee')).status).toBe('RETURNED');
  });

  it('gives every paper its own date, never one time for all of them', async () => {
    await createType('DLNC', [stepOf('dept_manager'), stepOf('factory_manager')]);
    await grantEmployee();
    const first = await submitted('DLNC');
    const second = await submitted('DLNC');
    expect((await act(first, 'deptmanager', 'return', { comment: 'First paper needs its supplier' })).status).toBe(204);
    await h.pool.query(`UPDATE document_deadlines SET due_at = due_at - interval '1 hour' WHERE document_id = $1`, [first]);
    expect((await act(second, 'deptmanager', 'return', { comment: 'Second paper needs its quote' })).status).toBe(204);

    const a = (await deadlinesOf(first)).find((r) => r.kind === 'resubmit')!;
    const b = (await deadlinesOf(second)).find((r) => r.kind === 'resubmit')!;
    expect(new Date(a.due_at).toISOString()).not.toBe(new Date(b.due_at).toISOString());
  });
});

describe('a resubmission starts a new deadline', () => {
  it('closes the return deadline it met and opens a stage deadline for the new cycle', async () => {
    await createType('DLND', [stepOf('dept_manager'), stepOf('factory_manager')]);
    await grantEmployee();
    const id = await submitted('DLND');
    expect((await act(id, 'deptmanager', 'return', { comment: 'The supplier name is missing' })).status).toBe(204);

    // Age the return deadline so the renewed one is unmistakably a different instant.
    await h.pool.query(`UPDATE document_deadlines SET due_at = due_at - interval '10 hour' WHERE document_id = $1`, [id]);
    const returned = (await deadlinesOf(id)).find((r) => r.kind === 'resubmit')!;

    expect((await act(id, 'employee', 'submit')).status).toBe(204);

    const rows = await deadlinesOf(id);
    const old = rows.find((r) => r.kind === 'resubmit')!;
    const opened = rows.find((r) => r.kind === 'step' && r.closed_at === null)!;
    expect(old.outcome).toBe('met');
    expect(old.closed_at).not.toBeNull();
    expect(opened.revision).toBe(2);
    expect(opened.step_no).toBe(1);
    expect(opened.closed_at).toBeNull();
    // The new cycle's stage deadline is counted from now, not carried over from the return.
    expect(new Date(opened.due_at).toISOString()).not.toBe(new Date(returned.due_at).toISOString());
    expect(hoursBetween(opened.due_at, new Date())).toBeGreaterThanOrEqual(23);

    const detail = await detailAs(id, 'employee');
    expect(detail.revision).toBe(2);
    expect(detail.deadline.kind).toBe('step');
    expect(detail.deadline.dueAt).toBe(new Date(opened.due_at).toISOString());

    // The stage the paper now waits on is told its own date, in the notice that goes with the new cycle.
    const waiting = (await notificationsFor(h.ids.deptmanager!, 'awaiting_action', id)).at(-1);
    expect(waiting?.dueAt).toBe(new Date(opened.due_at).toISOString());
  });

  it('closes a stage deadline when the stage is decided, and opens the next stage its own', async () => {
    await createType('DLNE', [stepOf('dept_manager'), stepOf('factory_manager')]);
    await grantEmployee();
    const id = await submitted('DLNE');
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(204);

    const rows = await deadlinesOf(id);
    const first = rows.find((r) => r.kind === 'step' && r.step_no === 1)!;
    const second = rows.find((r) => r.kind === 'step' && r.step_no === 2)!;
    expect(first.outcome).toBe('met');
    expect(second.closed_at).toBeNull();
    expect(new Date(second.due_at).getTime()).toBeGreaterThanOrEqual(new Date(first.due_at).getTime());
  });

  it('stops every clock on a paper that is withdrawn', async () => {
    await createType('DLNF', [stepOf('dept_manager'), stepOf('factory_manager')]);
    await grantEmployee();
    const id = await submitted('DLNF');
    // A paper in review cannot be withdrawn; one that came back to its writer can.
    expect((await act(id, 'employee', 'withdraw')).status).toBe(409);
    expect((await act(id, 'deptmanager', 'return', { comment: 'The quantity does not match the order' })).status).toBe(204);
    expect((await act(id, 'employee', 'withdraw')).status).toBe(204);
    const rows = await deadlinesOf(id);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.closed_at !== null)).toBe(true);
    expect(rows.find((r) => r.kind === 'resubmit')!.outcome).toBe('superseded');
    expect((await detailAs(id, 'cfo')).deadline).toBeNull();
  });
});

describe('the deadline sweep', () => {
  it('reminds once inside the window, reports lateness once after it, and never repeats either', async () => {
    await createType('DLNG', [stepOf('dept_manager'), stepOf('factory_manager')]);
    await grantEmployee();
    const id = await submitted('DLNG');
    expect((await act(id, 'deptmanager', 'return', { comment: 'The delivery date is missing' })).status).toBe(204);

    // Far from the date: nothing to say.
    expect((await h.services.deadlines.sweep()).reminded + (await h.services.deadlines.sweep()).overdue).toBe(0);
    expect(await notificationsFor(h.ids.employee!, 'resubmit_due_soon', id)).toHaveLength(0);

    // Inside the reminder window.
    await h.pool.query(`UPDATE document_deadlines SET due_at = now() + interval '1 hour' WHERE document_id = $1`, [id]);
    expect((await h.services.deadlines.sweep()).reminded).toBe(1);
    const reminded = await notificationsFor(h.ids.employee!, 'resubmit_due_soon', id);
    expect(reminded).toHaveLength(1);
    expect(reminded[0]!.kind).toBe('due_soon');
    expect(await notificationsFor(h.ids.employee!, 'resubmit_due_soon', id)).toHaveLength(1);
    expect((await h.services.deadlines.sweep()).reminded).toBe(0);

    // Past the date.
    await h.pool.query(`UPDATE document_deadlines SET due_at = now() - interval '2 hour' WHERE document_id = $1`, [id]);
    expect((await h.services.deadlines.sweep()).overdue).toBe(1);
    expect(await notificationsFor(h.ids.employee!, 'resubmit_overdue', id)).toHaveLength(1);
    expect((await h.services.deadlines.sweep()).overdue).toBe(0);
    expect((await detailAs(id, 'employee')).deadline.overdue).toBe(true);
  });
});

describe('everyone concerned hears about a new paper and a new cycle', () => {
  it('tells the rest of the route about a new paper, but not the writer nor the stage it waits on', async () => {
    await createType('DLNH', [stepOf('dept_manager'), stepOf('factory_manager'), stepOf('accountant')]);
    await grantEmployee();
    const id = await submitted('DLNH');

    const laterStages = [...(await notificationsFor(h.ids.factorymanager!, 'document_created', id)), ...(await notificationsFor(h.ids.accountant!, 'document_created', id))];
    expect(laterStages.length).toBeGreaterThan(0);
    expect(laterStages[0]!.typeCode).toBe('DLNH');
    expect(typeof laterStages[0]!.number).toBe('string');

    // The writer is not told about their own paper, and the stage it waits on gets the action notice instead.
    expect(await notificationsFor(h.ids.employee!, 'document_created', id)).toHaveLength(0);
    expect(await notificationsFor(h.ids.deptmanager!, 'document_created', id)).toHaveLength(0);
    expect((await notificationsFor(h.ids.deptmanager!, 'awaiting_action', id)).length).toBeGreaterThan(0);
  });

  it('tells everyone who holds a role in a new cycle, and the people who own cycle definitions', async () => {
    const before = (await h.pool.query(`SELECT count(*)::int AS n FROM notifications WHERE event = 'cycle_created'`)).rows[0].n as number;
    await createType('DLNI', [stepOf('dept_manager'), stepOf('accountant'), stepOf('gm')]);
    const accountant = await notificationsFor(h.ids.accountant!, 'cycle_created');
    expect(accountant.some((p) => p.code === 'DLNI')).toBe(true);
    // The CFO owns the definitions and is told even though this cycle has no CFO stage.
    expect((await notificationsFor(h.ids.cfo!, 'cycle_created')).some((p) => p.code === 'DLNI')).toBe(true);
    // A role the cycle never uses is not told about it.
    expect((await notificationsFor(h.ids.accountsadmin!, 'cycle_created')).some((p) => p.code === 'DLNI')).toBe(false);
    expect((await h.pool.query(`SELECT count(*)::int AS n FROM notifications WHERE event = 'cycle_created'`)).rows[0].n as number).toBeGreaterThan(before);
  });

  it('announces a new version of a cycle only when the route actually changed', async () => {
    const typeId = await createType('DLNJ', [stepOf('dept_manager'), stepOf('factory_manager')]);
    const count = async () => (await h.pool.query(`SELECT count(*)::int AS n FROM notifications WHERE event = 'cycle_created' AND payload->>'code' = 'DLNJ'`)).rows[0].n as number;
    const before = await count();

    const body = {
      nameEn: 'DLNJ renamed only',
      nameAr: 'نوع DLNJ',
      creatorRoles: ['standard_user'],
      amountRequired: false,
      minAttachments: 0,
      enabled: true,
      terminalState: 'APPROVED',
      fields: [{ key: 'note', type: 'text', required: true, labelKey: 'custom.note', labelEn: 'Note', labelAr: 'ملاحظة' }],
      steps: [stepOf('dept_manager'), stepOf('factory_manager')],
    };
    expect((await h.call('PUT', `/admin/document-types/${typeId}`, { token: tokens.cfo!, body })).status).toBe(200);
    expect(await count()).toBe(before);

    const changed = { ...body, steps: [stepOf('dept_manager'), stepOf('factory_manager'), stepOf('accountant')] };
    expect((await h.call('PUT', `/admin/document-types/${typeId}`, { token: tokens.cfo!, body: changed })).status).toBe(200);
    expect(await count()).toBeGreaterThan(before);
  });
});
