import { afterAll, beforeAll, expect } from 'vitest';
import { startHarness, TEST_PASSWORD, type Harness } from '../harness.js';
import { base32Decode, hotpCode, totpCounter } from '../../../src/domain/totp.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

beforeAll(async () => {
  h.value = await startHarness({ TOTP_CHALLENGE_MAX_ATTEMPTS: '3' });
}, 180_000);

afterAll(async () => {
  await h.value?.stop();
});

export const CSRF = { 'x-requested-with': 'flow' };

export const employeeTotp: { value: { secret: string; recoveryCodes: string[]; } } = { value: undefined as unknown as { secret: string; recoveryCodes: string[]; } };

export const creds = (key: string) => ({ email: `${key}@flow.test`, password: TEST_PASSWORD });

export const cookieFrom = (r: { headers?: Record<string, unknown> }): string => String(r.headers?.['set-cookie']).split(';')[0] ?? '';

export const codeFor = (secretBase32: string, steps = 0): string =>
  hotpCode(base32Decode(secretBase32)!, totpCounter(Date.now(), 30) + steps, 6);

export async function enroll(key: string): Promise<{ secret: string; recoveryCodes: string[]; token: string; cookie: string }> {
  const login = await h.value.call('POST', '/auth/login', { body: creds(key) });
  const token: string = login.body.accessToken;
  const cookie = cookieFrom(login);
  const started = await h.value.call('POST', '/me/totp/enroll', { token, body: { password: TEST_PASSWORD } });
  expect(started.status).toBe(200);
  expect(started.body.otpauthUri).toContain('otpauth://totp/');
  expect(started.body.qrModules.length).toBeGreaterThan(20);
  const confirmed = await h.value.call('POST', '/me/totp/confirm', { token, body: { code: codeFor(started.body.secret) } });
  expect(confirmed.status).toBe(200);
  expect(confirmed.body.recoveryCodes).toHaveLength(10);
  return { secret: started.body.secret, recoveryCodes: confirmed.body.recoveryCodes, token, cookie };
}

export async function rewindCounter(key: string): Promise<void> {
  await h.value.pool.query(
    `UPDATE user_totp SET last_counter = last_counter - 10
      WHERE user_id = (SELECT id FROM users WHERE email = $1)`,
    [`${key}@flow.test`],
  );
}
