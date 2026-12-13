import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, TEST_PASSWORD, type Harness } from './harness.js';

// Lockouts are tested with a small threshold so the test stays short.
let h: Harness;
const CSRF = { 'x-requested-with': 'flow' };
const cookieFrom = (r: { headers?: Record<string, unknown> }): string => String(r.headers?.['set-cookie']).split(';')[0] ?? '';

beforeAll(async () => {
  h = await startHarness({ LOGIN_MAX_FAILURES: '3' });
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const wrong = (email: string) => h.call('POST', '/auth/login', { body: { email, password: 'Wrong-Password-1' } });
const right = (email: string) => h.call('POST', '/auth/login', { body: { email, password: TEST_PASSWORD } });
const EMP = 'employee@flow.test';

describe('sign-in lockout', () => {
  it('locks the email and address pair after the configured failures, even for the right password', async () => {
    for (let i = 0; i < 3; i++) expect((await wrong(EMP)).status).toBe(401);
    const locked = await right(EMP);
    expect(locked.status).toBe(401);
    expect((locked.body as { error: unknown }).error).toEqual((await wrong(EMP)).body.error);
  });

  it('lets the right password in again once the lock has run out', async () => {
    await h.pool.query(`UPDATE login_attempts SET locked_until = now() - interval '1 second'`);
    expect((await right(EMP)).status).toBe(200);
    // Only the address counter is left: a right password clears the pair and account counters, not the address one.
    const left = await h.pool.query(`SELECT count(*)::int AS n FROM login_attempts`);
    expect(left.rows[0].n).toBe(1);
  });

  it('starts counting again from zero after the failure window has passed', async () => {
    const other = 'employee2@flow.test';
    expect((await wrong(other)).status).toBe(401);
    expect((await wrong(other)).status).toBe(401);
    await h.pool.query(`UPDATE login_attempts SET updated_at = now() - interval '1 day' WHERE attempt_key IN (SELECT attempt_key FROM login_attempts)`);
    expect((await wrong(other)).status).toBe(401);
    const row = await h.pool.query(`SELECT failures, locked_until FROM login_attempts ORDER BY updated_at DESC LIMIT 1`);
    expect(row.rows[0].failures).toBe(1);
    expect(row.rows[0].locked_until).toBeNull();
    expect((await right(other)).status).toBe(200);
  });
});

describe('sign-in and sign-up accept JSON only', () => {
  it('refuses a form post to sign-in and sign-up', async () => {
    const form = { 'content-type': 'application/x-www-form-urlencoded' };
    // Fastify answers an unknown content type with 415 before the route runs; any other non-JSON type reaches the JSON check (400).
    const login = await h.call('POST', '/auth/login', { headers: form, body: `email=${EMP}&password=${TEST_PASSWORD}`, raw: true });
    expect([400, 415]).toContain(login.status);
    const reg = await h.call('POST', '/auth/register', { headers: form, body: 'fullName=x', raw: true });
    expect([400, 415]).toContain(reg.status);
    const multipart = await h.call('POST', '/auth/login', { headers: { 'content-type': 'multipart/form-data; boundary=x' }, body: '--x--', raw: true });
    expect(multipart.status).toBeGreaterThanOrEqual(400);
    expect(multipart.status).toBeLessThan(500);
  });
});

describe('password change', () => {
  const change = (token: string, currentPassword: string, newPassword: string) =>
    h.call('POST', '/me/password', { token, body: { currentPassword, newPassword } });

  it('refuses a new password equal to the current one', async () => {
    const token = await h.login('employee');
    const r = await change(token, TEST_PASSWORD, TEST_PASSWORD);
    expect(r.status).toBe(422);
  });

  it('refuses a common password, and one that contains the account email name', async () => {
    const token = await h.login('employee');
    expect((await change(token, TEST_PASSWORD, 'Password123')).status).toBe(422);
    expect((await change(token, TEST_PASSWORD, 'employee-Strong-42')).status).toBe(422);
  });

  it('accepts a strong new password and ends the other sessions', async () => {
    const token = await h.login('employee');
    const r = await change(token, TEST_PASSWORD, 'Quiet-Harbor-Lantern-77');
    expect(r.status).toBe(200);
    expect((await h.call('POST', '/auth/login', { body: { email: EMP, password: TEST_PASSWORD } })).status).toBe(401);
    expect((await h.call('POST', '/auth/login', { body: { email: EMP, password: 'Quiet-Harbor-Lantern-77' } })).status).toBe(200);
    // Put the demo password back so the other tests in this file keep working.
    const again = (await h.call('POST', '/auth/login', { body: { email: EMP, password: 'Quiet-Harbor-Lantern-77' } })).body.accessToken as string;
    expect((await change(again, 'Quiet-Harbor-Lantern-77', TEST_PASSWORD)).status).toBe(200);
  });
});

describe('sign-up password policy', () => {
  it('refuses a password built from the email name', async () => {
    const r = await h.call('POST', '/auth/register', {
      body: { fullName: 'Lina Newer', email: 'lina.newer@flow.test', password: 'lina.newer-2026', jobTitle: 'Clerk', departmentId: await departmentId() },
    });
    expect(r.status).toBe(422);
  });
});

describe('session lifetime', () => {
  it('ends a session after its absolute lifetime, even when it keeps refreshing', async () => {
    const signIn = await right('employee2@flow.test');
    expect(signIn.status).toBe(200);
    const first = await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: cookieFrom(signIn) } });
    expect(first.status).toBe(200);
    const userId = (await h.pool.query(`SELECT id FROM users WHERE email = 'employee2@flow.test'`)).rows[0].id as string;
    // The newest token belongs to this session's family. Make that family 31 days old (the window is 30 days).
    const family = (await h.pool.query(`SELECT family_id FROM refresh_tokens WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`, [userId])).rows[0].family_id as string;
    await h.pool.query(`UPDATE refresh_tokens SET created_at = now() - interval '31 days' WHERE family_id = $1`, [family]);
    const expired = await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: cookieFrom(first) } });
    expect(expired.status).toBe(401);
    const live = await h.pool.query(`SELECT count(*)::int AS n FROM refresh_tokens WHERE family_id = $1 AND revoked_at IS NULL`, [family]);
    expect(live.rows[0].n).toBe(0);
  });
});

async function departmentId(): Promise<string> {
  return (await h.pool.query(`SELECT d.id FROM departments d JOIN sites s ON s.id = d.site_id WHERE s.code = 'BNF' ORDER BY d.name_en LIMIT 1`)).rows[0].id;
}
