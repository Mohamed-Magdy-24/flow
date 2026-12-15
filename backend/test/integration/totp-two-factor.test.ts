import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, TEST_PASSWORD, type Harness } from './harness.js';
import { base32Decode, hotpCode, totpCounter } from '../../src/domain/totp.js';

let h: Harness;

beforeAll(async () => {
  h = await startHarness({ TOTP_CHALLENGE_MAX_ATTEMPTS: '3' });
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const CSRF = { 'x-requested-with': 'flow' };
/** The employee account's enrollment, shared by the sign-in tests that follow it. */
let employeeTotp: { secret: string; recoveryCodes: string[] };
const creds = (key: string) => ({ email: `${key}@flow.test`, password: TEST_PASSWORD });
const cookieFrom = (r: { headers?: Record<string, unknown> }): string => String(r.headers?.['set-cookie']).split(';')[0] ?? '';

/** The code an authenticator would show `steps` time steps from now. */
const codeFor = (secretBase32: string, steps = 0): string =>
  hotpCode(base32Decode(secretBase32)!, totpCounter(Date.now(), 30) + steps, 6);

/** Enrolls an account end to end and returns its secret and recovery codes. */
async function enroll(key: string): Promise<{ secret: string; recoveryCodes: string[]; token: string; cookie: string }> {
  const login = await h.call('POST', '/auth/login', { body: creds(key) });
  const token: string = login.body.accessToken;
  const cookie = cookieFrom(login);
  const started = await h.call('POST', '/me/totp/enroll', { token, body: { password: TEST_PASSWORD } });
  expect(started.status).toBe(200);
  expect(started.body.otpauthUri).toContain('otpauth://totp/');
  expect(started.body.qrModules.length).toBeGreaterThan(20);
  const confirmed = await h.call('POST', '/me/totp/confirm', { token, body: { code: codeFor(started.body.secret) } });
  expect(confirmed.status).toBe(200);
  expect(confirmed.body.recoveryCodes).toHaveLength(10);
  return { secret: started.body.secret, recoveryCodes: confirmed.body.recoveryCodes, token, cookie };
}

/** Simulates time passing so the next code is fresh instead of a replay of the confirming one. */
async function rewindCounter(key: string): Promise<void> {
  await h.pool.query(
    `UPDATE user_totp SET last_counter = last_counter - 10
      WHERE user_id = (SELECT id FROM users WHERE email = $1)`,
    [`${key}@flow.test`],
  );
}

describe('two-factor authentication (TOTP)', () => {
  it('enrollment needs the password, a right code to confirm, and stores no plaintext', async () => {
    const token = await h.login('employee');
    expect((await h.call('GET', '/me/totp', { token })).body).toMatchObject({ enabled: false, recoveryCodesLeft: 0 });

    const wrongPassword = await h.call('POST', '/me/totp/enroll', { token, body: { password: 'not-the-password' } });
    expect(wrongPassword.status).toBe(422);

    const started = await h.call('POST', '/me/totp/enroll', { token, body: { password: TEST_PASSWORD } });
    expect(started.status).toBe(200);
    expect(String(started.headers?.['cache-control'])).toContain('no-store');

    // A pending enrollment does not change sign-in yet.
    expect((await h.call('POST', '/auth/login', { body: creds('employee') })).body.accessToken).toBeTruthy();

    const wrongCode = await h.call('POST', '/me/totp/confirm', { token, body: { code: '000000' } });
    // 000000 is wrong unless the authenticator happens to show it this step.
    if (codeFor(started.body.secret) !== '000000') expect(wrongCode.status).toBe(422);

    const confirmed = await h.call('POST', '/me/totp/confirm', { token, body: { code: codeFor(started.body.secret) } });
    expect(confirmed.status).toBe(200);
    const recoveryCodes: string[] = confirmed.body.recoveryCodes;
    expect(recoveryCodes).toHaveLength(10);

    const status = await h.call('GET', '/me/totp', { token });
    expect(status.body).toMatchObject({ enabled: true, recoveryCodesLeft: 10, enrollmentPending: false });

    // Enrolling again while it is on is refused.
    expect((await h.call('POST', '/me/totp/enroll', { token, body: { password: TEST_PASSWORD } })).status).toBe(409);

    // Neither the secret nor a recovery code is readable from the database.
    const row = (await h.pool.query(
      `SELECT t.secret_sealed FROM user_totp t JOIN users u ON u.id = t.user_id WHERE u.email = 'employee@flow.test'`,
    )).rows[0];
    expect(row.secret_sealed).not.toContain(started.body.secret);
    const hashes = (await h.pool.query(
      `SELECT c.code_hash FROM totp_recovery_codes c JOIN users u ON u.id = c.user_id WHERE u.email = 'employee@flow.test'`,
    )).rows.map((r) => r.code_hash as string);
    for (const code of recoveryCodes) expect(hashes.join()).not.toContain(code.replaceAll('-', ''));

    // Keep the secret for the sign-in tests below.
    employeeTotp = { secret: started.body.secret, recoveryCodes };
  });

  it('sign-in owes a code: no session until it arrives, a replay is refused, the challenge is single-use', async () => {
    const { secret } = employeeTotp;
    const login = await h.call('POST', '/auth/login', { body: creds('employee') });
    expect(login.status).toBe(200);
    expect(login.body.twoFactorRequired).toBe(true);
    expect(login.body.accessToken).toBeUndefined();
    expect(String(login.headers?.['set-cookie'] ?? '')).not.toContain('flow_rt=');
    const challengeToken: string = login.body.challengeToken;

    // The confirming code again is a replay.
    const replay = await h.call('POST', '/auth/login/totp', { body: { challengeToken, code: codeFor(secret) } });
    expect(replay.status).toBe(401);

    // The next step's code signs in and sets the session cookie.
    const done = await h.call('POST', '/auth/login/totp', {
      body: { challengeToken, code: codeFor(secret, 1), rememberMe: true },
    });
    expect(done.status).toBe(200);
    expect(done.body.accessToken).toBeTruthy();
    expect(String(done.headers?.['set-cookie'])).toContain('flow_rt=');
    expect((await h.call('GET', '/me', { token: done.body.accessToken })).status).toBe(200);

    // The same challenge cannot be spent twice.
    const again = await h.call('POST', '/auth/login/totp', { body: { challengeToken, code: codeFor(secret, 1) } });
    expect(again.status).toBe(401);
  });

  it('a recovery code signs in once, is audited, and never works again', async () => {
    const { recoveryCodes } = employeeTotp;
    const login = await h.call('POST', '/auth/login', { body: creds('employee') });
    const done = await h.call('POST', '/auth/login/totp', {
      body: { challengeToken: login.body.challengeToken, code: recoveryCodes[0]!.toLowerCase() },
    });
    expect(done.status).toBe(200);

    const status = await h.call('GET', '/me/totp', { token: done.body.accessToken });
    expect(status.body.recoveryCodesLeft).toBe(9);

    const audit = await h.pool.query(
      `SELECT 1 FROM audit_log WHERE action = 'totp_recovery_code_used'
        AND entity_id = (SELECT id FROM users WHERE email = 'employee@flow.test')`,
    );
    expect(audit.rows.length).toBeGreaterThan(0);

    const second = await h.call('POST', '/auth/login', { body: creds('employee') });
    const reused = await h.call('POST', '/auth/login/totp', {
      body: { challengeToken: second.body.challengeToken, code: recoveryCodes[0] },
    });
    expect(reused.status).toBe(401);
  });

  it('wrong codes kill the challenge at the attempt limit and count toward lockout', async () => {
    const { secret } = await enroll('employee2');
    await rewindCounter('employee2');
    const login = await h.call('POST', '/auth/login', { body: creds('employee2') });
    const challengeToken: string = login.body.challengeToken;
    const wrong = codeFor(secret) === '000000' ? '111111' : '000000';
    for (let i = 0; i < 3; i += 1) {
      expect((await h.call('POST', '/auth/login/totp', { body: { challengeToken, code: wrong } })).status).toBe(401);
    }
    // Even the right code cannot revive a dead challenge.
    expect((await h.call('POST', '/auth/login/totp', { body: { challengeToken, code: codeFor(secret) } })).status).toBe(401);
    const audit = await h.pool.query(`SELECT 1 FROM audit_log WHERE action = 'totp_challenge_exhausted'`);
    expect(audit.rows.length).toBeGreaterThan(0);

    // A fresh password sign-in issues a fresh challenge and the right code works.
    const fresh = await h.call('POST', '/auth/login', { body: creds('employee2') });
    const done = await h.call('POST', '/auth/login/totp', {
      body: { challengeToken: fresh.body.challengeToken, code: codeFor(secret) },
    });
    expect(done.status).toBe(200);
  });

  it('an expired challenge is refused', async () => {
    const login = await h.call('POST', '/auth/login', { body: creds('employee2') });
    await h.pool.query(`UPDATE totp_login_challenges SET expires_at = now() - interval '1 minute'`);
    const r = await h.call('POST', '/auth/login/totp', { body: { challengeToken: login.body.challengeToken, code: '123456' } });
    expect(r.status).toBe(401);
  });

  it('turning it off takes password and code, and ends other sessions', async () => {
    const { secret, token, cookie } = await enroll('accountant');
    await rewindCounter('accountant');
    // A second signed-in device.
    const login = await h.call('POST', '/auth/login', { body: creds('accountant') });
    const second = await h.call('POST', '/auth/login/totp', {
      body: { challengeToken: login.body.challengeToken, code: codeFor(secret) },
    });
    expect(second.status).toBe(200);
    const secondCookie = cookieFrom(second);
    await rewindCounter('accountant');

    expect(
      (await h.call('POST', '/me/totp/disable', { token, body: { password: 'wrong', code: codeFor(secret) } })).status,
    ).toBe(422);
    const wrongCode = codeFor(secret) === '000000' ? '111111' : '000000';
    expect(
      (await h.call('POST', '/me/totp/disable', { token, body: { password: TEST_PASSWORD, code: wrongCode } })).status,
    ).toBe(422);

    const off = await h.call('POST', '/me/totp/disable', { token, headers: { cookie }, body: { password: TEST_PASSWORD, code: codeFor(secret) } });
    expect(off.status).toBe(204);
    expect((await h.call('GET', '/me/totp', { token })).body.enabled).toBe(false);
    // Sign-in is password-only again, and the other device was signed out.
    expect((await h.call('POST', '/auth/login', { body: creds('accountant') })).body.accessToken).toBeTruthy();
    const refresh = await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: secondCookie }, body: {} });
    expect(refresh.status).toBe(401);
    const audit = await h.pool.query(`SELECT 1 FROM audit_log WHERE action = 'disable_totp'`);
    expect(audit.rows.length).toBeGreaterThan(0);
  });

  it('regenerating recovery codes replaces the set', async () => {
    const { secret, recoveryCodes, token } = await enroll('supervisor');
    await rewindCounter('supervisor');
    const fresh = await h.call('POST', '/me/totp/recovery-codes', {
      token,
      body: { password: TEST_PASSWORD, code: codeFor(secret) },
    });
    expect(fresh.status).toBe(200);
    expect(fresh.body.recoveryCodes).toHaveLength(10);
    expect(fresh.body.recoveryCodes).not.toContain(recoveryCodes[0]);

    const login = await h.call('POST', '/auth/login', { body: creds('supervisor') });
    const old = await h.call('POST', '/auth/login/totp', {
      body: { challengeToken: login.body.challengeToken, code: recoveryCodes[0] },
    });
    expect(old.status).toBe(401);
    const done = await h.call('POST', '/auth/login/totp', {
      body: { challengeToken: login.body.challengeToken, code: fresh.body.recoveryCodes[0] },
    });
    expect(done.status).toBe(200);
  });

  it('an administrator can reset a lost authenticator, within the same fences as a password reset', async () => {
    const employeeId = (await h.pool.query(`SELECT id FROM users WHERE email = 'employee@flow.test'`)).rows[0].id as string;
    const cfo = await h.login('cfo');

    // The capability is visible in /me for the roles that hold it.
    const me = await h.call('GET', '/me', { token: cfo });
    expect(me.body.effective['security.resetTwoFactor']).toBe(true);

    // The capability sits in the default bundle of exactly the roles that reset passwords
    // (migration 091): saving one of those roles rewrites its generated rules from the
    // bundle, so a bundle without it would silently take the reset away.
    const bundle = await h.pool.query(
      `SELECT role_code FROM role_capabilities WHERE capability = 'security.resetTwoFactor' ORDER BY role_code`,
    );
    expect(bundle.rows.map((r: { role_code: string }) => r.role_code)).toEqual(
      ['administrator', 'cfo', 'gm', 'system_admin'],
    );

    const reset = await h.call('POST', `/access/users/${employeeId}/totp-reset`, { token: cfo, body: {} });
    expect(reset.status).toBe(200);
    expect(reset.body.wasEnabled).toBe(true);
    // Password-only sign-in again, and the reset is audited.
    expect((await h.call('POST', '/auth/login', { body: creds('employee') })).body.accessToken).toBeTruthy();
    const audit = await h.pool.query(`SELECT 1 FROM audit_log WHERE action = 'admin_reset_totp' AND entity_id = $1`, [employeeId]);
    expect(audit.rows.length).toBeGreaterThan(0);

    // Resetting again is a no-op that says so.
    const again = await h.call('POST', `/access/users/${employeeId}/totp-reset`, { token: cfo, body: {} });
    expect(again.body.wasEnabled).toBe(false);

    // Without the capability: refused. Own account: refused. A top approver: refused.
    const employee = await h.login('employee');
    expect((await h.call('POST', `/access/users/${employeeId}/totp-reset`, { token: employee, body: {} })).status).toBe(403);
    const cfoId = (await h.pool.query(`SELECT id FROM users WHERE email = 'cfo@flow.test'`)).rows[0].id as string;
    expect((await h.call('POST', `/access/users/${cfoId}/totp-reset`, { token: cfo, body: {} })).status).toBe(403);
    await enroll('gm');
    const gmId = (await h.pool.query(`SELECT id FROM users WHERE email = 'gm@flow.test'`)).rows[0].id as string;
    expect((await h.call('POST', `/access/users/${gmId}/totp-reset`, { token: cfo, body: {} })).status).toBe(403);
  });
});
