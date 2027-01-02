import { describe, expect, it } from 'vitest';
import { TEST_PASSWORD } from '../harness.js';
import { PIN, NEW_PIN, WEAK_PINS, clearLock, cookieFrom, h, passwordStep, pinRow, submitPin } from './setup.js';

/**
 * His order of 2027-01-02: two-step verification is a PIN the person sets himself and types at
 * sign-in. No authenticator app, no code from anywhere, no email. These are the behaviours the
 * screens promise, so they are what the test holds: a PIN that is refused when it is guessable, a
 * wrong PIN that says what is wrong and what to do, and a temporary lock after repeated attempts.
 */
describe('the PIN is the only second factor', () => {
  it('offers no authenticator path at all', async () => {
    // The schema first: the authenticator's tables are gone and the PIN's are there.
    const tables = await h.value.pool.query(
      `SELECT to_regclass('public.user_totp') AS totp,
              to_regclass('public.totp_recovery_codes') AS codes,
              to_regclass('public.totp_login_challenges') AS challenges,
              to_regclass('public.user_pins') AS pins,
              to_regclass('public.pin_login_challenges') AS pin_challenges`,
    );
    expect(tables.rows[0]).toMatchObject({ totp: null, codes: null, challenges: null });
    expect(tables.rows[0].pins).toBeTruthy();
    expect(tables.rows[0].pin_challenges).toBeTruthy();

    const token = await h.value.login('employee');
    // Every TOTP surface is gone, not hidden behind a flag.
    expect((await h.value.call('GET', '/me/totp', { token })).status).toBe(404);
    expect((await h.value.call('POST', '/me/totp/enroll', { token, body: { password: TEST_PASSWORD } })).status).toBe(404);
    expect((await h.value.call('POST', '/me/totp/confirm', { token, body: { code: '000000' } })).status).toBe(404);
    expect((await h.value.call('POST', '/auth/login/totp', { body: { challengeToken: 'x', code: '000000' } })).status).toBe(404);
  });

  it('sets a PIN with the password, refuses a guessable one by name, and stores no plaintext', async () => {
    const token = await h.value.login('employee');
    expect((await h.value.call('GET', '/me/pin', { token })).body).toMatchObject({ enabled: false });

    expect((await h.value.call('POST', '/me/pin', { token, body: { password: 'not-the-password', pin: PIN } })).status).toBe(422);
    for (const weak of WEAK_PINS) {
      const refused = await h.value.call('POST', '/me/pin', { token, body: { password: TEST_PASSWORD, pin: weak } });
      expect(refused.status, `PIN ${weak} must be refused`).toBe(422);
      // The refusal names the field and says what a PIN has to be.
      expect(String(refused.body.error?.fields?.pin ?? '')).not.toBe('');
    }

    const set = await h.value.call('POST', '/me/pin', { token, body: { password: TEST_PASSWORD, pin: PIN } });
    expect(set.status).toBe(200);
    expect((await h.value.call('GET', '/me/pin', { token })).body).toMatchObject({ enabled: true });

    const row = await pinRow('employee');
    expect(row).toBeTruthy();
    expect(row!.pin_hash).not.toContain(PIN);
    expect(row!.pin_hash.length).toBeGreaterThan(20);
    // Setting it again while it is on is a change, not a second factor.
    expect((await h.value.call('POST', '/me/pin', { token, body: { password: TEST_PASSWORD, pin: NEW_PIN } })).status).toBe(409);
  });

  it('issues no session until the PIN arrives, and the challenge is single use', async () => {
    const first = await passwordStep('employee');
    expect(first.status).toBe(200);
    expect(first.body.pinRequired).toBe(true);
    expect(first.body.accessToken).toBeUndefined();
    expect(String(first.headers?.['set-cookie'] ?? '')).not.toContain('flow_rt=');
    const challengeToken = String(first.body.challengeToken);
    expect(challengeToken.length).toBeGreaterThan(20);

    const accepted = await submitPin(challengeToken, PIN);
    expect(accepted.status).toBe(200);
    expect(accepted.body.accessToken).toBeTruthy();
    expect(cookieFrom(accepted)).toContain('flow_rt=');

    // The same challenge cannot raise a second session.
    expect((await submitPin(challengeToken, PIN)).status).toBe(401);
  });

  it('names the cause of a wrong PIN, locks after repeated attempts, and unlocks with the window', async () => {
    await clearLock('employee');
    const login = await passwordStep('employee');
    const challengeToken = String(login.body.challengeToken);

    const wrong = await submitPin(challengeToken, '999999');
    expect(wrong.status).toBe(401);
    // Cause and fix, not a bare refusal.
    expect(String(wrong.body.error?.message ?? '')).toMatch(/PIN/i);
    expect(String(wrong.body.error?.fields?.pin ?? '')).not.toBe('');
    expect((await pinRow('employee'))!.failed_attempts).toBe(1);

    // Two more wrong attempts reach the limit of three.
    await submitPin(challengeToken, '999998');
    const third = await submitPin(challengeToken, '999997');
    expect(third.status).toBe(423);
    expect(String(third.body.error?.message ?? '')).toMatch(/minute/i);

    // While locked, even the right PIN is refused, and the refusal says how long.
    const lockedRight = await submitPin(String((await passwordStep('employee')).body.challengeToken), PIN);
    expect(lockedRight.status).toBe(423);
    expect((await pinRow('employee'))!.locked_until).toBeTruthy();

    await clearLock('employee');
    const after = await submitPin(String((await passwordStep('employee')).body.challengeToken), PIN);
    expect(after.status).toBe(200);
    expect(after.body.accessToken).toBeTruthy();
    expect((await pinRow('employee'))!.failed_attempts).toBe(0);
  });

  it('changes the PIN with the current one, and an administrator reset returns the account to password only', async () => {
    const first = await passwordStep('employee');
    const token = String((await submitPin(String(first.body.challengeToken), PIN)).body.accessToken);
    expect((await h.value.call('PUT', '/me/pin', { token, body: { currentPin: '000001', pin: NEW_PIN } })).status).toBe(422);
    const changed = await h.value.call('PUT', '/me/pin', { token, body: { currentPin: PIN, pin: NEW_PIN } });
    expect(changed.status).toBe(200);
    const signIn = await passwordStep('employee');
    expect((await submitPin(String(signIn.body.challengeToken), NEW_PIN)).status).toBe(200);

    const admin = await h.value.login('cfo');
    const reset = await h.value.call('POST', `/access/users/${await userId('employee')}/pin-reset`, { token: admin });
    expect(reset.status).toBe(200);
    const plain = await passwordStep('employee');
    expect(plain.body.accessToken).toBeTruthy();
    expect(plain.body.pinRequired).toBeFalsy();
    const audit = await h.value.pool.query(
      "SELECT 1 FROM audit_log WHERE action = 'admin_reset_pin' ORDER BY seq DESC LIMIT 1",
    );
    expect(audit.rows.length).toBe(1);
  });
});

async function userId(key: string): Promise<string> {
  const r = await h.value.pool.query('SELECT id FROM users WHERE email = $1', [`${key}@flow.test`]);
  return String(r.rows[0].id);
}
