import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, TEST_PASSWORD, type Harness } from './harness.js';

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
    expect((audit.rows[0]?.after as { via?: string })?.via).toBe('stage_holder');

    // The person it moved to can actually decide it; the one it moved from cannot.
    const byOld = await h.call('POST', `/documents/${id}/approve`, { token: fadi, body: { version } });
    expect(byOld.status).toBe(403);
    const byNew = await h.call('POST', `/documents/${id}/approve`, { token: farah, body: { version } });
    expect([200, 204], JSON.stringify(byNew.body)).toContain(byNew.status);
  }, 120_000);


  it('lets another holder of the stage take it over, so a paper cannot strand when its holder is away', async () => {
    const { id, version } = await paperAtFactoryStage('Reassignment of an assigned stage');
    // Fadi hands it to Farah, then Farah is away: Fadi must still be able to hand it on.
    const first = await h.call('POST', `/documents/${id}/reassign`, { token: fadi, body: { version, userId: h.ids['factorymanager2'] } });
    expect([200, 204], JSON.stringify(first.body)).toContain(first.status);
    expect(await openAssignee(id)).toBe(h.ids['factorymanager2']);

    // A third person who can hold the stage.
    const third = await h.pool.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash, status) SELECT 'Tarek Stand-in', 'standin@flow.local', password_hash, 'active' FROM users WHERE id = $1 RETURNING id`,
      [h.ids['factorymanager']],
    );
    const standInId = third.rows[0]!.id;
    await h.pool.query('INSERT INTO user_sites (user_id, site_id) VALUES ($1, $2)', [standInId, h.sites.F1]);
    await h.pool.query(
      `INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = 'factory_manager'`,
      [standInId],
    );

    const detail = await h.call('GET', `/documents/${id}`, { token: cfo });
    const moved = await h.call('POST', `/documents/${id}/reassign`, { token: fadi, body: { version: detail.body.version, userId: standInId } });
    expect([200, 204], JSON.stringify(moved.body)).toContain(moved.status);
    expect(await openAssignee(id)).toBe(standInId);
    const standIn = await h.call('POST', '/auth/login', { body: { email: 'standin@flow.local', password: 'Correct-Horse-Battery-9' } });
    expect(standIn.status, JSON.stringify(standIn.body)).toBe(200);
    expect(await inboxHas(standIn.body.accessToken as string, id)).toBe(true);
    expect(await inboxHas(farah, id)).toBe(false);
  }, 120_000);


  it('lets an administrator move a stage whose only holder is away, and records that the right did it', async () => {
    // A factory stage whose only holder is one manager: the other loses the factory, so nobody but
    // Farah can hold it, and she is the one who is away.
    await h.pool.query('DELETE FROM user_sites WHERE user_id = $1 AND site_id = $2', [h.ids['factorymanager'], h.sites.F1]);
    try {
      const { id, version } = await paperAtFactoryStage('Only one holder, and she is away');
      const standIn = await h.pool.query<{ id: string }>(
        `INSERT INTO users (full_name, email, password_hash, status) SELECT 'Tarek Stand-in', 'standin2@flow.local', password_hash, 'active' FROM users WHERE id = $1 RETURNING id`,
        [h.ids['factorymanager']],
      );
      const standInId = standIn.rows[0]!.id;
      await h.pool.query('INSERT INTO user_sites (user_id, site_id) VALUES ($1, $2)', [standInId, h.sites.F1]);
      await h.pool.query(`INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = 'factory_manager'`, [standInId]);

      // An administrator holds the right by default and cannot hold this stage at all, and moves it
      // anyway. The administrator role is not granted through the account screen - the top approval
      // roles are set up by the installation - so the account is written the way the seed writes one.
      const made = await h.pool.query<{ id: string }>(
        `INSERT INTO users (full_name, email, password_hash, status) SELECT 'Adel Administrator', 'admin@flow.test', password_hash, 'active' FROM users WHERE id = $1 RETURNING id`,
        [h.ids['cfo']],
      );
      const adminId = made.rows[0]!.id;
      await h.pool.query('INSERT INTO user_sites (user_id, site_id) VALUES ($1, $2)', [adminId, h.sites.F1]);
      await h.pool.query(`INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code IN ('standard_user', 'administrator')`, [adminId]);
      const adminToken = (await h.call('POST', '/auth/login', { body: { email: 'admin@flow.test', password: TEST_PASSWORD } })).body.accessToken as string;
      const seen = await h.call('GET', `/documents/${id}`, { token: adminToken });
      expect(seen.body.actions.reassign).toBe(true);
      const moved = await h.call('POST', `/documents/${id}/reassign`, { token: adminToken, body: { version, userId: standInId } });
      expect([200, 204], JSON.stringify(moved.body)).toContain(moved.status);
      expect(await openAssignee(id)).toBe(standInId);

      const audit = await h.pool.query<{ after: { assigneeId?: string; via?: string } | null }>(
        `SELECT after FROM audit_log WHERE entity = 'document' AND entity_id = $1 AND action = 'reassign' ORDER BY at DESC LIMIT 1`,
        [id],
      );
      expect(audit.rows[0]?.after?.assigneeId).toBe(standInId);
      expect(audit.rows[0]?.after?.via).toBe('reassignment_right');

      const login = await h.call('POST', '/auth/login', { body: { email: 'standin2@flow.local', password: TEST_PASSWORD } });
      expect(login.status, JSON.stringify(login.body)).toBe(200);
      expect(await inboxHas(login.body.accessToken as string, id)).toBe(true);
    } finally {
      await h.pool.query('INSERT INTO user_sites (user_id, site_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [h.ids['factorymanager'], h.sites.F1]);
    }
  }, 120_000);

  it('refuses a plain user who neither holds the stage nor holds the reassignment right', async () => {
    const { id, version } = await paperAtFactoryStage('Reassignment by someone with neither ground');
    // The creator can open the paper, holds no stage of it and has no right over it.
    // The screen does not offer the control either, so the button and the server agree.
    const seen = await h.call('GET', `/documents/${id}`, { token: employee });
    expect(seen.body.actions.reassign).toBe(false);
    const refused = await h.call('POST', `/documents/${id}/reassign`, { token: employee, body: { version, userId: h.ids['factorymanager2'] } });
    expect(refused.status).toBe(403);
    expect(await openAssignee(id)).toBeNull();
    const audit = await h.pool.query(`SELECT 1 FROM audit_log WHERE entity_id = $1 AND action = 'reassign'`, [id]);
    expect(audit.rows).toEqual([]);
  }, 120_000);

  it('refuses a read-only share: a colleague given the paper to read cannot move its stage', async () => {
    const { id, version } = await paperAtFactoryStage('Reassignment by a reader who was only shared it');
    const made = await h.call('POST', '/users', {
      token: cfo,
      body: { email: 'reader@flow.test', fullName: 'Reem Reader', password: TEST_PASSWORD, roleCodes: ['standard_user'], siteIds: [h.sites.F1] },
    });
    expect(made.status, JSON.stringify(made.body)).toBe(201);
    await h.pool.query('INSERT INTO document_shares (document_id, user_id, granted_by) VALUES ($1, $2, $3)', [id, made.body.id as string, h.ids.employee]);
    const readerToken = (await h.call('POST', '/auth/login', { body: { email: 'reader@flow.test', password: TEST_PASSWORD } })).body.accessToken as string;
    // The share really does let them open the paper's files...
    expect((await h.call('GET', `/documents/${id}/attachments`, { token: readerToken })).status).toBe(200);
    // ...but read-only means the stage does not move for them, even though the reassignment right is
    // every account's and the person they are handing to holds the stage.
    const refused = await h.call('POST', `/documents/${id}/reassign`, { token: readerToken, body: { version, userId: h.ids['factorymanager2'] } });
    expect(refused.status).toBe(404);
    expect(await openAssignee(id)).toBeNull();
    const audit = await h.pool.query(`SELECT 1 FROM audit_log WHERE entity_id = $1 AND action = 'reassign'`, [id]);
    expect(audit.rows).toEqual([]);
  }, 120_000);

  it('refuses an account in another factory, which holds the same reassignment right', async () => {
    const { id, version } = await paperAtFactoryStage('Reassignment from another factory');
    const stranger = await h.login('employee2');
    const refused = await h.call('POST', `/documents/${id}/reassign`, { token: stranger, body: { version, userId: h.ids['factorymanager2'] } });
    expect(refused.status).toBe(404);
    expect(await openAssignee(id)).toBeNull();
    const audit = await h.pool.query(`SELECT 1 FROM audit_log WHERE entity_id = $1 AND action = 'reassign'`, [id]);
    expect(audit.rows).toEqual([]);
  }, 120_000);

  it('writes nothing at all when the colleague cannot act on the step', async () => {
    const { id, version } = await paperAtFactoryStage('Reassignment refused');
    const before = await h.pool.query<{ n: string }>(`SELECT count(*) AS n FROM audit_log WHERE entity_id = $1 AND action = 'reassign'`, [id]);
    // Refused whoever asks: here a holder of the stage, handing it to someone who could not act on it.
    const refused = await h.call('POST', `/documents/${id}/reassign`, { token: fadi, body: { version, userId: h.ids['employee'] } });
    expect(refused.status).toBe(422);
    const after = await h.pool.query<{ n: string }>(`SELECT count(*) AS n FROM audit_log WHERE entity_id = $1 AND action = 'reassign'`, [id]);
    expect(after.rows[0]!.n).toBe(before.rows[0]!.n);
    expect(await openAssignee(id)).toBeNull();
    const notices = await h.pool.query(`SELECT 1 FROM notifications WHERE document_id = $1 AND event = 'document_reassigned'`, [id]);
    expect(notices.rows).toEqual([]);
  }, 120_000);
});
