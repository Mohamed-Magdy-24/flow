import { describe, expect, it } from 'vitest';
import { TEST_PASSWORD } from '../harness.js';
import { paperAtFactoryStage, openAssignee, inboxHas, fadi, h, farah, cfo, employee } from './setup.js';

describe('reassigning a stage', () => {
it('moves the paper to the chosen person in the record, in their approvals, and out of the other holder’s', async () => {
    const { id, version } = await paperAtFactoryStage('Reassignment moves the paper');

    // Before the hand-over the stage belongs to the role, so both managers see it.
    expect(await openAssignee(id)).toBeNull();
    expect(await inboxHas(fadi.value, id)).toBe(true);

    // Reassignment is done by someone who holds the step: a factory manager hands it to his colleague.
    const moved = await h.value.call('POST', `/documents/${id}/reassign`, { token: fadi.value, body: { version, userId: h.value.ids['factorymanager2'] } });
    expect([200, 204], JSON.stringify(moved.body)).toContain(moved.status);

    // The record: the open stage now names the new holder, and only them.
    expect(await openAssignee(id)).toBe(h.value.ids['factorymanager2']);

    // The list follows the record, not the role.
    expect(await inboxHas(farah.value, id)).toBe(true);
    expect(await inboxHas(fadi.value, id)).toBe(false);

    // The audit line says what happened, with both sides.
    const audit = await h.value.pool.query<{ after: { assigneeId?: string } | null }>(
      `SELECT after FROM audit_log WHERE entity = 'document' AND entity_id = $1 AND action = 'reassign' ORDER BY at DESC LIMIT 1`,
      [id],
    );
    expect(audit.rows[0]?.after?.assigneeId).toBe(h.value.ids['factorymanager2']);
    expect((audit.rows[0]?.after as { via?: string })?.via).toBe('stage_holder');

    // The person it moved to can actually decide it; the one it moved from cannot.
    const byOld = await h.value.call('POST', `/documents/${id}/approve`, { token: fadi.value, body: { version } });
    expect(byOld.status).toBe(403);
    const byNew = await h.value.call('POST', `/documents/${id}/approve`, { token: farah.value, body: { version } });
    expect([200, 204], JSON.stringify(byNew.body)).toContain(byNew.status);
  }, 120_000);
it('lets another holder of the stage take it over, so a paper cannot strand when its holder is away', async () => {
    const { id, version } = await paperAtFactoryStage('Reassignment of an assigned stage');
    // Fadi hands it to Farah, then Farah is away: Fadi must still be able to hand it on.
    const first = await h.value.call('POST', `/documents/${id}/reassign`, { token: fadi.value, body: { version, userId: h.value.ids['factorymanager2'] } });
    expect([200, 204], JSON.stringify(first.body)).toContain(first.status);
    expect(await openAssignee(id)).toBe(h.value.ids['factorymanager2']);

    // A third person who can hold the stage.
    const third = await h.value.pool.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash, status) SELECT 'Tarek Stand-in', 'standin@flow.local', password_hash, 'active' FROM users WHERE id = $1 RETURNING id`,
      [h.value.ids['factorymanager']],
    );
    const standInId = third.rows[0]!.id;
    await h.value.pool.query('INSERT INTO user_sites (user_id, site_id) VALUES ($1, $2)', [standInId, h.value.sites.F1]);
    await h.value.pool.query(
      `INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = 'factory_manager'`,
      [standInId],
    );

    const detail = await h.value.call('GET', `/documents/${id}`, { token: cfo.value });
    const moved = await h.value.call('POST', `/documents/${id}/reassign`, { token: fadi.value, body: { version: detail.body.version, userId: standInId } });
    expect([200, 204], JSON.stringify(moved.body)).toContain(moved.status);
    expect(await openAssignee(id)).toBe(standInId);
    const standIn = await h.value.call('POST', '/auth/login', { body: { email: 'standin@flow.local', password: 'Correct-Horse-Battery-9' } });
    expect(standIn.status, JSON.stringify(standIn.body)).toBe(200);
    expect(await inboxHas(standIn.body.accessToken as string, id)).toBe(true);
    expect(await inboxHas(farah.value, id)).toBe(false);
  }, 120_000);
it('lets an administrator move a stage whose only holder is away, and records that the right did it', async () => {
    // A factory stage whose only holder is one manager: the other loses the factory, so nobody but
    // Farah can hold it, and she is the one who is away.
    await h.value.pool.query('DELETE FROM user_sites WHERE user_id = $1 AND site_id = $2', [h.value.ids['factorymanager'], h.value.sites.F1]);
    try {
      const { id, version } = await paperAtFactoryStage('Only one holder, and she is away');
      const standIn = await h.value.pool.query<{ id: string }>(
        `INSERT INTO users (full_name, email, password_hash, status) SELECT 'Tarek Stand-in', 'standin2@flow.local', password_hash, 'active' FROM users WHERE id = $1 RETURNING id`,
        [h.value.ids['factorymanager']],
      );
      const standInId = standIn.rows[0]!.id;
      await h.value.pool.query('INSERT INTO user_sites (user_id, site_id) VALUES ($1, $2)', [standInId, h.value.sites.F1]);
      await h.value.pool.query(`INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = 'factory_manager'`, [standInId]);

      // An administrator holds the right by default and cannot hold this stage at all, and moves it
      // anyway. The administrator role is not granted through the account screen - the top approval
      // roles are set up by the installation - so the account is written the way the seed writes one.
      const made = await h.value.pool.query<{ id: string }>(
        `INSERT INTO users (full_name, email, password_hash, status) SELECT 'Adel Administrator', 'admin@flow.test', password_hash, 'active' FROM users WHERE id = $1 RETURNING id`,
        [h.value.ids['cfo']],
      );
      const adminId = made.rows[0]!.id;
      await h.value.pool.query('INSERT INTO user_sites (user_id, site_id) VALUES ($1, $2)', [adminId, h.value.sites.F1]);
      await h.value.pool.query(`INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code IN ('standard_user', 'administrator')`, [adminId]);
      const adminToken = (await h.value.call('POST', '/auth/login', { body: { email: 'admin@flow.test', password: TEST_PASSWORD } })).body.accessToken as string;
      const seen = await h.value.call('GET', `/documents/${id}`, { token: adminToken });
      expect(seen.body.actions.reassign).toBe(true);
      const moved = await h.value.call('POST', `/documents/${id}/reassign`, { token: adminToken, body: { version, userId: standInId } });
      expect([200, 204], JSON.stringify(moved.body)).toContain(moved.status);
      expect(await openAssignee(id)).toBe(standInId);

      const audit = await h.value.pool.query<{ after: { assigneeId?: string; via?: string } | null }>(
        `SELECT after FROM audit_log WHERE entity = 'document' AND entity_id = $1 AND action = 'reassign' ORDER BY at DESC LIMIT 1`,
        [id],
      );
      expect(audit.rows[0]?.after?.assigneeId).toBe(standInId);
      expect(audit.rows[0]?.after?.via).toBe('reassignment_right');

      const login = await h.value.call('POST', '/auth/login', { body: { email: 'standin2@flow.local', password: TEST_PASSWORD } });
      expect(login.status, JSON.stringify(login.body)).toBe(200);
      expect(await inboxHas(login.body.accessToken as string, id)).toBe(true);
    } finally {
      await h.value.pool.query('INSERT INTO user_sites (user_id, site_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [h.value.ids['factorymanager'], h.value.sites.F1]);
    }
  }, 120_000);
it('refuses a plain user who neither holds the stage nor holds the reassignment right', async () => {
    const { id, version } = await paperAtFactoryStage('Reassignment by someone with neither ground');
    // The creator can open the paper, holds no stage of it and has no right over it.
    // The screen does not offer the control either, so the button and the server agree.
    const seen = await h.value.call('GET', `/documents/${id}`, { token: employee.value });
    expect(seen.body.actions.reassign).toBe(false);
    const refused = await h.value.call('POST', `/documents/${id}/reassign`, { token: employee.value, body: { version, userId: h.value.ids['factorymanager2'] } });
    expect(refused.status).toBe(403);
    expect(await openAssignee(id)).toBeNull();
    const audit = await h.value.pool.query(`SELECT 1 FROM audit_log WHERE entity_id = $1 AND action = 'reassign'`, [id]);
    expect(audit.rows).toEqual([]);
  }, 120_000);
it('refuses a read-only share: a colleague given the paper to read cannot move its stage', async () => {
    const { id, version } = await paperAtFactoryStage('Reassignment by a reader who was only shared it');
    const made = await h.value.call('POST', '/users', {
      token: cfo.value,
      body: { email: 'reader@flow.test', fullName: 'Reem Reader', password: TEST_PASSWORD, roleCodes: ['standard_user'], siteIds: [h.value.sites.F1] },
    });
    expect(made.status, JSON.stringify(made.body)).toBe(202);
    const gm = await h.value.login('gm');
    expect((await h.value.call('POST', `/privilege-changes/${made.body.privilegeChangeRequestId}/approve`, { token: gm, body: {} })).status).toBe(200);
    await h.value.pool.query('INSERT INTO document_shares (document_id, user_id, granted_by) VALUES ($1, $2, $3)', [id, made.body.id as string, h.value.ids.employee]);
    const readerToken = (await h.value.call('POST', '/auth/login', { body: { email: 'reader@flow.test', password: TEST_PASSWORD } })).body.accessToken as string;
    // The share really does let them open the paper's files...
    expect((await h.value.call('GET', `/documents/${id}/attachments`, { token: readerToken })).status).toBe(200);
    // ...but read-only means the stage does not move for them, even though the reassignment right is
    // every account's and the person they are handing to holds the stage.
    const refused = await h.value.call('POST', `/documents/${id}/reassign`, { token: readerToken, body: { version, userId: h.value.ids['factorymanager2'] } });
    expect(refused.status).toBe(404);
    expect(await openAssignee(id)).toBeNull();
    const audit = await h.value.pool.query(`SELECT 1 FROM audit_log WHERE entity_id = $1 AND action = 'reassign'`, [id]);
    expect(audit.rows).toEqual([]);
  }, 120_000);
it('refuses an account in another factory, which holds the same reassignment right', async () => {
    const { id, version } = await paperAtFactoryStage('Reassignment from another factory');
    const stranger = await h.value.login('employee2');
    const refused = await h.value.call('POST', `/documents/${id}/reassign`, { token: stranger, body: { version, userId: h.value.ids['factorymanager2'] } });
    expect(refused.status).toBe(404);
    expect(await openAssignee(id)).toBeNull();
    const audit = await h.value.pool.query(`SELECT 1 FROM audit_log WHERE entity_id = $1 AND action = 'reassign'`, [id]);
    expect(audit.rows).toEqual([]);
  }, 120_000);
it('writes nothing at all when the colleague cannot act on the step', async () => {
    const { id, version } = await paperAtFactoryStage('Reassignment refused');
    const before = await h.value.pool.query<{ n: string }>(`SELECT count(*) AS n FROM audit_log WHERE entity_id = $1 AND action = 'reassign'`, [id]);
    // Refused whoever asks: here a holder of the stage, handing it to someone who could not act on it.
    const refused = await h.value.call('POST', `/documents/${id}/reassign`, { token: fadi.value, body: { version, userId: h.value.ids['employee'] } });
    expect(refused.status).toBe(422);
    const after = await h.value.pool.query<{ n: string }>(`SELECT count(*) AS n FROM audit_log WHERE entity_id = $1 AND action = 'reassign'`, [id]);
    expect(after.rows[0]!.n).toBe(before.rows[0]!.n);
    expect(await openAssignee(id)).toBeNull();
    const notices = await h.value.pool.query(`SELECT 1 FROM notifications WHERE document_id = $1 AND event = 'document_reassigned'`, [id]);
    expect(notices.rows).toEqual([]);
  }, 120_000);
});
