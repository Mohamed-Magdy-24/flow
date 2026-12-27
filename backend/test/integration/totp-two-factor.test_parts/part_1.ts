import { describe, expect, it } from 'vitest';
import { TEST_PASSWORD } from '../harness.js';
import { h, creds, codeFor, employeeTotp, enroll, rewindCounter, cookieFrom, CSRF } from './part_0.js';

describe('two-factor authentication (TOTP)', () => {
it('enrollment needs the password, a right code to confirm, and stores no plaintext', async () => {
    const token = await h.value.login('employee');
    expect((await h.value.call('GET', '/me/totp', { token })).body).toMatchObject({ enabled: false, recoveryCodesLeft: 0 });

    const wrongPassword = await h.value.call('POST', '/me/totp/enroll', { token, body: { password: 'not-the-password' } });
    expect(wrongPassword.status).toBe(422);

    const started = await h.value.call('POST', '/me/totp/enroll', { token, body: { password: TEST_PASSWORD } });
    expect(started.status).toBe(200);
    expect(String(started.headers?.['cache-control'])).toContain('no-store');

    // A pending enrollment does not change sign-in yet.
    expect((await h.value.call('POST', '/auth/login', { body: creds('employee') })).body.accessToken).toBeTruthy();

    const wrongCode = await h.value.call('POST', '/me/totp/confirm', { token, body: { code: '000000' } });
    // 000000 is wrong unless the authenticator happens to show it this step.
    if (codeFor(started.body.secret) !== '000000') expect(wrongCode.status).toBe(422);

    const confirmed = await h.value.call('POST', '/me/totp/confirm', { token, body: { code: codeFor(started.body.secret) } });
    expect(confirmed.status).toBe(200);
    const recoveryCodes: string[] = confirmed.body.recoveryCodes;
    expect(recoveryCodes).toHaveLength(10);

    const status = await h.value.call('GET', '/me/totp', { token });
    expect(status.body).toMatchObject({ enabled: true, recoveryCodesLeft: 10, enrollmentPending: false });

    // Enrolling again while it is on is refused.
    expect((await h.value.call('POST', '/me/totp/enroll', { token, body: { password: TEST_PASSWORD } })).status).toBe(409);

    // Neither the secret nor a recovery code is readable from the database.
    const row = (await h.value.pool.query(
      `SELECT t.secret_sealed FROM user_totp t JOIN users u ON u.id = t.user_id WHERE u.email = 'employee@flow.test'`,
    )).rows[0];
    expect(row.secret_sealed).not.toContain(started.body.secret);
    const hashes = (await h.value.pool.query(
      `SELECT c.code_hash FROM totp_recovery_codes c JOIN users u ON u.id = c.user_id WHERE u.email = 'employee@flow.test'`,
    )).rows.map((r) => r.code_hash as string);
    for (const code of recoveryCodes) expect(hashes.join()).not.toContain(code.replaceAll('-', ''));

    // Keep the secret for the sign-in tests below.
    employeeTotp.value = { secret: started.body.secret, recoveryCodes };
  });
it('sign-in owes a code: no session until it arrives, a replay is refused, the challenge is single-use', async () => {
    const { secret } = employeeTotp.value;
    const login = await h.value.call('POST', '/auth/login', { body: creds('employee') });
    expect(login.status).toBe(200);
    expect(login.body.twoFactorRequired).toBe(true);
    expect(login.body.accessToken).toBeUndefined();
    expect(String(login.headers?.['set-cookie'] ?? '')).not.toContain('flow_rt=');
    const challengeToken: string = login.body.challengeToken;

    // The confirming code again is a replay.
    const replay = await h.value.call('POST', '/auth/login/totp', { body: { challengeToken, code: codeFor(secret) } });
    expect(replay.status).toBe(401);

    // The next step's code signs in and sets the session cookie.
    const done = await h.value.call('POST', '/auth/login/totp', {
      body: { challengeToken, code: codeFor(secret, 1), rememberMe: true },
    });
    expect(done.status).toBe(200);
    expect(done.body.accessToken).toBeTruthy();
    expect(String(done.headers?.['set-cookie'])).toContain('flow_rt=');
    expect((await h.value.call('GET', '/me', { token: done.body.accessToken })).status).toBe(200);

    // The same challenge cannot be spent twice.
    const again = await h.value.call('POST', '/auth/login/totp', { body: { challengeToken, code: codeFor(secret, 1) } });
    expect(again.status).toBe(401);
  });
it('a recovery code signs in once, is audited, and never works again', async () => {
    const { recoveryCodes } = employeeTotp.value;
    const login = await h.value.call('POST', '/auth/login', { body: creds('employee') });
    const done = await h.value.call('POST', '/auth/login/totp', {
      body: { challengeToken: login.body.challengeToken, code: recoveryCodes[0]!.toLowerCase() },
    });
    expect(done.status).toBe(200);

    const status = await h.value.call('GET', '/me/totp', { token: done.body.accessToken });
    expect(status.body.recoveryCodesLeft).toBe(9);

    const audit = await h.value.pool.query(
      `SELECT 1 FROM audit_log WHERE action = 'totp_recovery_code_used'
        AND entity_id = (SELECT id FROM users WHERE email = 'employee@flow.test')`,
    );
    expect(audit.rows.length).toBeGreaterThan(0);

    const second = await h.value.call('POST', '/auth/login', { body: creds('employee') });
    const reused = await h.value.call('POST', '/auth/login/totp', {
      body: { challengeToken: second.body.challengeToken, code: recoveryCodes[0] },
    });
    expect(reused.status).toBe(401);
  });
it('wrong codes kill the challenge at the attempt limit and count toward lockout', async () => {
    const { secret } = await enroll('employee2');
    await rewindCounter('employee2');
    const login = await h.value.call('POST', '/auth/login', { body: creds('employee2') });
    const challengeToken: string = login.body.challengeToken;
    const wrong = codeFor(secret) === '000000' ? '111111' : '000000';
    for (let i = 0; i < 3; i += 1) {
      expect((await h.value.call('POST', '/auth/login/totp', { body: { challengeToken, code: wrong } })).status).toBe(401);
    }
    // Even the right code cannot revive a dead challenge.
    expect((await h.value.call('POST', '/auth/login/totp', { body: { challengeToken, code: codeFor(secret) } })).status).toBe(401);
    const audit = await h.value.pool.query(`SELECT 1 FROM audit_log WHERE action = 'totp_challenge_exhausted'`);
    expect(audit.rows.length).toBeGreaterThan(0);

    // A fresh password sign-in issues a fresh challenge and the right code works.
    const fresh = await h.value.call('POST', '/auth/login', { body: creds('employee2') });
    const done = await h.value.call('POST', '/auth/login/totp', {
      body: { challengeToken: fresh.body.challengeToken, code: codeFor(secret) },
    });
    expect(done.status).toBe(200);
  });
it('an expired challenge is refused', async () => {
    const login = await h.value.call('POST', '/auth/login', { body: creds('employee2') });
    await h.value.pool.query(`UPDATE totp_login_challenges SET expires_at = now() - interval '1 minute'`);
    const r = await h.value.call('POST', '/auth/login/totp', { body: { challengeToken: login.body.challengeToken, code: '123456' } });
    expect(r.status).toBe(401);
  });
it('turning it off takes password and code, and ends other sessions', async () => {
    const { secret, token, cookie } = await enroll('accountant');
    await rewindCounter('accountant');
    // A second signed-in device.
    const login = await h.value.call('POST', '/auth/login', { body: creds('accountant') });
    const second = await h.value.call('POST', '/auth/login/totp', {
      body: { challengeToken: login.body.challengeToken, code: codeFor(secret) },
    });
    expect(second.status).toBe(200);
    const secondCookie = cookieFrom(second);
    await rewindCounter('accountant');

    expect(
      (await h.value.call('POST', '/me/totp/disable', { token, body: { password: 'wrong', code: codeFor(secret) } })).status,
    ).toBe(422);
    const wrongCode = codeFor(secret) === '000000' ? '111111' : '000000';
    expect(
      (await h.value.call('POST', '/me/totp/disable', { token, body: { password: TEST_PASSWORD, code: wrongCode } })).status,
    ).toBe(422);

    const off = await h.value.call('POST', '/me/totp/disable', { token, headers: { cookie }, body: { password: TEST_PASSWORD, code: codeFor(secret) } });
    expect(off.status).toBe(204);
    expect((await h.value.call('GET', '/me/totp', { token })).body.enabled).toBe(false);
    // Sign-in is password-only again, and the other device was signed out.
    expect((await h.value.call('POST', '/auth/login', { body: creds('accountant') })).body.accessToken).toBeTruthy();
    const refresh = await h.value.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: secondCookie }, body: {} });
    expect(refresh.status).toBe(401);
    const audit = await h.value.pool.query(`SELECT 1 FROM audit_log WHERE action = 'disable_totp'`);
    expect(audit.rows.length).toBeGreaterThan(0);
  });
});
