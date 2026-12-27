import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const tokens: Record<string, string> = {};

export const RESUBMIT_HOURS = 72;

export const REMIND_HOURS = 12;

beforeAll(async () => {
  h.value = await startHarness({ RETURN_RESUBMIT_HOURS: String(RESUBMIT_HOURS), RETURN_REMIND_HOURS: String(REMIND_HOURS) });
  for (const key of ['cfo', 'gm', 'employee', 'deptmanager', 'factorymanager', 'accountant', 'accountsadmin']) tokens[key] = await h.value.login(key);
}, 180_000);

afterAll(async () => {
  await h.value?.stop();
});

export const stepOf = (roleCode: string, extra: Record<string, unknown> = {}) => ({
  roleCode,
  resolver: roleCode === 'dept_manager' ? 'creator_department_manager' : roleCode === 'factory_manager' ? 'creator_factory_manager' : 'fixed_role',
  actionKind: 'approve',
  ...extra,
});

export async function createType(code: string, steps: Record<string, unknown>[]): Promise<string> {
  const r = await h.value.call('POST', '/admin/document-types', {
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

export async function grantEmployee(): Promise<void> {
  const me = await h.value.call('GET', '/me', { token: tokens.employee! });
  const types = await h.value.call('GET', '/admin/document-types', { token: tokens.cfo! });
  const r = await h.value.call('PUT', `/access/users/${me.body.id}`, {
    token: tokens.cfo!,
    body: { typeCodes: types.body.items.map((x: { code: string }) => x.code), siteIds: [h.value.sites.F1] },
  });
  if (r.status === 202) {
    expect((await h.value.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
  } else {
    expect(r.status).toBe(204);
  }
}

export const versionOf = async (id: string): Promise<number> => ((await h.value.call('GET', `/documents/${id}`, { token: tokens.employee! })).body as { version: number }).version;

export async function draft(code: string): Promise<string> {
  const d = await h.value.call('POST', '/documents', { token: tokens.employee!, body: { typeCode: code, siteId: h.value.sites.F1, summary: 'Deadline check', payload: { note: 'x' } } });
  expect(d.status).toBe(201);
  return d.body.id as string;
}

export async function submitted(code: string): Promise<string> {
  const id = await draft(code);
  const r = await h.value.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: await versionOf(id) } });
  if (r.status !== 204) throw new Error(`submit ${code}: ${r.status} ${JSON.stringify(r.body)}`);
  return id;
}

export const act = async (id: string, as: string, action: string, body: Record<string, unknown> = {}) =>
  h.value.call('POST', `/documents/${id}/${action}`, { token: tokens[as]!, body: { version: await versionOf(id), ...body } });

export const detailAs = async (id: string, as: string) => (await h.value.call('GET', `/documents/${id}`, { token: tokens[as]! })).body;

export const deadlinesOf = async (id: string) =>
  (
    await h.value.pool.query(
      'SELECT revision, kind, step_no, due_at, closed_at, outcome FROM document_deadlines WHERE document_id = $1 ORDER BY set_at',
      [id],
    )
  ).rows as { revision: number; kind: string; step_no: number | null; due_at: Date; closed_at: Date | null; outcome: string | null }[];

export const notificationsFor = async (userId: string, event: string, documentId?: string) =>
  (
    await h.value.pool.query(
      `SELECT payload FROM notifications WHERE user_id = $1 AND event = $2 AND ($3::uuid IS NULL OR document_id = $3) ORDER BY created_at`,
      [userId, event, documentId ?? null],
    )
  ).rows.map((r) => r.payload as Record<string, unknown>);

export const hoursBetween = (later: Date, earlier: Date) => Math.round((new Date(later).getTime() - new Date(earlier).getTime()) / 3_600_000);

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

    const [notice] = await notificationsFor(h.value.ids.employee!, 'returned', id);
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
    await h.value.pool.query(`UPDATE document_deadlines SET due_at = due_at - interval '1 hour' WHERE document_id = $1`, [first]);
    expect((await act(second, 'deptmanager', 'return', { comment: 'Second paper needs its quote' })).status).toBe(204);

    const a = (await deadlinesOf(first)).find((r) => r.kind === 'resubmit')!;
    const b = (await deadlinesOf(second)).find((r) => r.kind === 'resubmit')!;
    expect(new Date(a.due_at).toISOString()).not.toBe(new Date(b.due_at).toISOString());
  });
});
