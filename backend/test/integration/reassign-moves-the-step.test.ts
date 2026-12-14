import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * Reassignment used to write an audit line and a notification and nothing else: the stage's assignee
 * stayed empty, the paper never reached the colleague, and three signals said it had. This reads the
 * record back rather than the API's answer.
 */
let h: Harness;
let cfo = '';
let employee = '';
let dina = '';
let fadi = '';
let farah = '';

beforeAll(async () => {
  h = await startHarness();
  cfo = await h.login('cfo');
  employee = await h.login('employee');
  dina = await h.login('deptmanager');
  fadi = await h.login('factorymanager');
  farah = await h.login('factorymanager2');
  // Two people who can hold the same stage at the same factory, so a hand-over between them is real.
  await h.pool.query('INSERT INTO user_sites (user_id, site_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [h.ids['factorymanager2'], h.sites.F1]);
}, 240_000);

afterAll(async () => {
  await h?.stop();
});

/** A purchase request walked to its second stage, which the factory managers hold. */
async function paperAtFactoryStage(summary: string): Promise<{ id: string; version: number }> {
  const created = await h.call('POST', '/documents', {
    token: employee,
    body: { typeCode: 'PR', siteId: h.sites.F1, summary, amount: null, currency: 'EGP', payload: { description: 'Spare bearings for line 2', requiredBy: '2026-12-20' } },
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  const id = created.body.id as string;
  const submitted = await h.call('POST', `/documents/${id}/submit`, { token: employee, body: { version: created.body.version } });
  expect([200, 204]).toContain(submitted.status);
  const afterSubmit = await h.call('GET', `/documents/${id}`, { token: cfo });
  const approved = await h.call('POST', `/documents/${id}/approve`, { token: dina, body: { version: afterSubmit.body.version } });
  expect([200, 204], JSON.stringify(approved.body)).toContain(approved.status);
  const detail = await h.call('GET', `/documents/${id}`, { token: cfo });
  expect(detail.body.status).toBe('IN_REVIEW');
  expect(detail.body.currentStep).toBe(2);
  return { id, version: detail.body.version };
}

const inboxHas = async (token: string, documentId: string): Promise<boolean> => {
  const r = await h.call('GET', '/inbox?limit=100', { token });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return JSON.stringify(r.body).includes(documentId);
};

const openAssignee = async (documentId: string): Promise<string | null> => {
  const r = await h.pool.query<{ assignee_id: string | null }>(
    `SELECT assignee_id FROM step_instances WHERE document_id = $1 AND step_no = 2 AND decided_at IS NULL`,
    [documentId],
  );
  return r.rows[0]?.assignee_id ?? null;
};

describe('reassigning a stage', () => {
  it('moves the paper to the chosen person in the record, in their approvals, and out of the other holder’s', async () => {
    const { id, version } = await paperAtFactoryStage('Reassignment moves the paper');

    // Before the hand-over the stage belongs to the role, so both managers see it.
    expect(await openAssignee(id)).toBeNull();
    expect(await inboxHas(fadi, id)).toBe(true);

    // Reassignment is done by someone who holds the step: a factory manager hands it to his colleague.
    const moved = await h.call('POST', `/documents/${id}/reassign`, { token: fadi, body: { version, userId: h.ids['factorymanager2'] } });
    expect([200, 204], JSON.stringify(moved.body)).toContain(moved.status);

    // The record: the open stage now names the new holder, and only them.
    expect(await openAssignee(id)).toBe(h.ids['factorymanager2']);

    // The list follows the record, not the role.
    expect(await inboxHas(farah, id)).toBe(true);
    expect(await inboxHas(fadi, id)).toBe(false);

    // The audit line says what happened, with both sides.
    const audit = await h.pool.query<{ after: { assigneeId?: string } | null }>(
      `SELECT after FROM audit_log WHERE entity = 'document' AND entity_id = $1 AND action = 'reassign' ORDER BY at DESC LIMIT 1`,
      [id],
    );
    expect(audit.rows[0]?.after?.assigneeId).toBe(h.ids['factorymanager2']);

    // The person it moved to can actually decide it; the one it moved from cannot.
    const byOld = await h.call('POST', `/documents/${id}/approve`, { token: fadi, body: { version } });
    expect(byOld.status).toBe(403);
    const byNew = await h.call('POST', `/documents/${id}/approve`, { token: farah, body: { version } });
    expect([200, 204], JSON.stringify(byNew.body)).toContain(byNew.status);
  }, 120_000);

  it('writes nothing at all when the colleague cannot act on the step', async () => {
    const { id, version } = await paperAtFactoryStage('Reassignment refused');
    const before = await h.pool.query<{ n: string }>(`SELECT count(*) AS n FROM audit_log WHERE entity_id = $1 AND action = 'reassign'`, [id]);
    const refused = await h.call('POST', `/documents/${id}/reassign`, { token: fadi, body: { version, userId: h.ids['employee'] } });
    expect(refused.status).toBe(422);
    const after = await h.pool.query<{ n: string }>(`SELECT count(*) AS n FROM audit_log WHERE entity_id = $1 AND action = 'reassign'`, [id]);
    expect(after.rows[0]!.n).toBe(before.rows[0]!.n);
    expect(await openAssignee(id)).toBeNull();
    const notices = await h.pool.query(`SELECT 1 FROM notifications WHERE document_id = $1 AND event = 'document_reassigned'`, [id]);
    expect(notices.rows).toEqual([]);
  }, 120_000);
});
