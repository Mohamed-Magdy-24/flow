import { afterAll, beforeAll, expect } from 'vitest';
import { startHarness, TEST_PASSWORD, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

/** His PIN: six digits, not a run and not a repeat, so the rule has something to accept. */
export const PIN = '284617';
export const NEW_PIN = '731948';
export const WEAK_PINS = ['123456', '654321', '111111', '000000', '1234', 'abcdef', '28461'];

beforeAll(async () => {
  h.value = await startHarness({ PIN_MAX_ATTEMPTS: '3', PIN_LOCK_MINUTES: '15' });
}, 180_000);

afterAll(async () => {
  await h.value?.stop();
});

export const creds = (key: string) => ({ email: `${key}@flow.test`, password: TEST_PASSWORD });

export const cookieFrom = (r: { headers?: Record<string, unknown> }): string =>
  String(r.headers?.['set-cookie']).split(';')[0] ?? '';

/** Sets the PIN the way the account screen does: signed in, password proved, PIN chosen. */
export async function setPin(key: string, pin = PIN): Promise<string> {
  const token = await h.value.login(key);
  const set = await h.value.call('POST', '/me/pin', { token, body: { password: TEST_PASSWORD, pin } });
  expect(set.status).toBe(200);
  return token;
}

export async function pinRow(key: string): Promise<{ pin_hash: string; failed_attempts: number; locked_until: Date | null } | undefined> {
  const r = await h.value.pool.query(
    `SELECT p.pin_hash, p.failed_attempts, p.locked_until
       FROM user_pins p JOIN users u ON u.id = p.user_id WHERE u.email = $1`,
    [`${key}@flow.test`],
  );
  return r.rows[0];
}

/** Ends a lock the way the clock would, so the unlock path is proved without waiting fifteen minutes. */
export async function clearLock(key: string): Promise<void> {
  await h.value.pool.query(
    `UPDATE user_pins SET failed_attempts = 0, locked_until = NULL
      WHERE user_id = (SELECT id FROM users WHERE email = $1)`,
    [`${key}@flow.test`],
  );
}

/** Signs in with the password only, which is the first step of every PIN sign-in. */
export async function passwordStep(key: string): Promise<{ status: number; body: Record<string, unknown>; headers?: Record<string, unknown> }> {
  return h.value.call('POST', '/auth/login', { body: creds(key) });
}

export async function submitPin(challengeToken: string, pin: string) {
  return h.value.call('POST', '/auth/login/pin', { body: { challengeToken, pin } });
}
