import { describe, expect, it } from 'vitest';
import { TEST_PASSWORD } from '../harness.js';
import { enroll, rewindCounter, h, codeFor, creds } from './part_0.js';

describe('two-factor authentication (TOTP)', () => {
it('regenerating recovery codes replaces the set', async () => {
    const { secret, recoveryCodes, token } = await enroll('supervisor');
    await rewindCounter('supervisor');
    const fresh = await h.value.call('POST', '/me/totp/recovery-codes', {
      token,
      body: { password: TEST_PASSWORD, code: codeFor(secret) },
    });
    expect(fresh.status).toBe(200);
    expect(fresh.body.recoveryCodes).toHaveLength(10);
    expect(fresh.body.recoveryCodes).not.toContain(recoveryCodes[0]);

    const login = await h.value.call('POST', '/auth/login', { body: creds('supervisor') });
    const old = await h.value.call('POST', '/auth/login/totp', {
      body: { challengeToken: login.body.challengeToken, code: recoveryCodes[0] },
    });
    expect(old.status).toBe(401);
    const done = await h.value.call('POST', '/auth/login/totp', {
      body: { challengeToken: login.body.challengeToken, code: fresh.body.recoveryCodes[0] },
    });
    expect(done.status).toBe(200);
  });
it('an administrator can reset a lost authenticator, within the same fences as a password reset', async () => {
    const employeeId = (await h.value.pool.query(`SELECT id FROM users WHERE email = 'employee@flow.test'`)).rows[0].id as string;
    const cfo = await h.value.login('cfo');

    // The capability is visible in /me for the roles that hold it.
    const me = await h.value.call('GET', '/me', { token: cfo });
    expect(me.body.effective['security.resetTwoFactor']).toBe(true);

    // The capability sits in the default bundle of exactly the roles that reset passwords
    // (migration 091): saving one of those roles rewrites its generated rules from the
    // bundle, so a bundle without it would silently take the reset away.
    const bundle = await h.value.pool.query(
      `SELECT role_code FROM role_capabilities WHERE capability = 'security.resetTwoFactor' ORDER BY role_code`,
    );
    expect(bundle.rows.map((r: { role_code: string }) => r.role_code)).toEqual(
      ['administrator', 'cfo', 'gm', 'system_admin'],
    );

    const reset = await h.value.call('POST', `/access/users/${employeeId}/totp-reset`, { token: cfo, body: {} });
    expect(reset.status).toBe(200);
    expect(reset.body.wasEnabled).toBe(true);
    // Password-only sign-in again, and the reset is audited.
    expect((await h.value.call('POST', '/auth/login', { body: creds('employee') })).body.accessToken).toBeTruthy();
    const audit = await h.value.pool.query(`SELECT 1 FROM audit_log WHERE action = 'admin_reset_totp' AND entity_id = $1`, [employeeId]);
    expect(audit.rows.length).toBeGreaterThan(0);

    // Resetting again is a no-op that says so.
    const again = await h.value.call('POST', `/access/users/${employeeId}/totp-reset`, { token: cfo, body: {} });
    expect(again.body.wasEnabled).toBe(false);

    // Without the capability: refused. Own account: refused. A top approver: refused.
    const employee = await h.value.login('employee');
    expect((await h.value.call('POST', `/access/users/${employeeId}/totp-reset`, { token: employee, body: {} })).status).toBe(403);
    const cfoId = (await h.value.pool.query(`SELECT id FROM users WHERE email = 'cfo@flow.test'`)).rows[0].id as string;
    expect((await h.value.call('POST', `/access/users/${cfoId}/totp-reset`, { token: cfo, body: {} })).status).toBe(403);
    await enroll('gm');
    const gmId = (await h.value.pool.query(`SELECT id FROM users WHERE email = 'gm@flow.test'`)).rows[0].id as string;
    expect((await h.value.call('POST', `/access/users/${gmId}/totp-reset`, { token: cfo, body: {} })).status).toBe(403);
  });
});
