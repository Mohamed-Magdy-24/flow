import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, TEST_PASSWORD, type Harness } from './harness.js';

let h: Harness;

beforeAll(async () => {
  h = await startHarness({ LOGIN_MAX_FAILURES: '3' });
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const creds = (key: string, password = TEST_PASSWORD) => ({ email: `${key}@flow.test`, password });
const CSRF = { 'x-requested-with': 'flow' };
// Returns the request Cookie header built from a response's Set-Cookie refresh cookie.
const cookieFrom = (r: { headers?: Record<string, unknown> }): string => String(r.headers?.['set-cookie']).split(';')[0] ?? '';

describe('authentication', () => {
  it('logs in and returns the profile with roles and factories', async () => {
    const r = await h.call('POST', '/auth/login', { body: creds('cfo') });
    expect(r.status).toBe(200);
    const me = await h.call('GET', '/me', { token: r.body.accessToken });
    expect(me.body.roles).toContain('cfo');
    expect(me.body.sites).toHaveLength(2);
  });

  it('returns the same generic error for unknown users and wrong passwords', async () => {
    const a = await h.call('POST', '/auth/login', { body: creds('nobody') });
    const b = await h.call('POST', '/auth/login', { body: creds('gm', 'wrong-password') });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body.error.code).toBe(b.body.error.code);
  });

  it('rotates refresh tokens and revokes the family when an old one is replayed', async () => {
    const login = await h.call('POST', '/auth/login', { body: creds('employee') });
    const first = cookieFrom(login);
    const rotated = await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: first }, body: {} });
    expect(rotated.status).toBe(200);
    expect(rotated.body.refreshToken).toBeUndefined();
    const second = cookieFrom(rotated);
    expect((await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: first }, body: {} })).status).toBe(401);
    expect((await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: second }, body: {} })).status).toBe(401);
  });

  it('logout revokes the session and clears the cookie', async () => {
    const login = await h.call('POST', '/auth/login', { body: creds('employee2') });
    const cookie = cookieFrom(login);
    const out = await h.call('POST', '/auth/logout', { headers: { ...CSRF, cookie }, body: {} });
    expect(out.status).toBe(204);
    expect(String(out.headers?.['set-cookie'])).toMatch(/flow_rt=;.*Max-Age=0/);
    expect((await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie }, body: {} })).status).toBe(401);
  });

  it('sets the refresh cookie HttpOnly, SameSite=Strict and scoped to the auth path', async () => {
    const login = await h.call('POST', '/auth/login', { body: creds('cfo') });
    const setCookie = String(login.headers?.['set-cookie']);
    expect(setCookie).toMatch(/^flow_rt=[^;]+;/);
    expect(setCookie).toContain('Path=/api/v1/auth');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Strict');
    expect(login.body.accessToken).toBeTruthy();
    expect(login.body.refreshToken).toBeUndefined();
  });

  it('remember me controls the cookie lifetime: a long Max-Age when on, a session cookie when off', async () => {
    const remembered = await h.call('POST', '/auth/login', { body: { ...creds('employee'), rememberMe: true } });
    expect(remembered.status).toBe(200);
    expect(String(remembered.headers?.['set-cookie'])).toMatch(/Max-Age=\d+/);

    const sessionOnly = await h.call('POST', '/auth/login', { body: { ...creds('employee'), rememberMe: false } });
    expect(sessionOnly.status).toBe(200);
    expect(String(sessionOnly.headers?.['set-cookie'])).not.toMatch(/flow_rt=[^;]+;[^,]*Max-Age=[1-9]/);

    // Absent means off too. The token inside still refreshes while the browser keeps it.
    const implicit = await h.call('POST', '/auth/login', { body: creds('employee') });
    expect(String(implicit.headers?.['set-cookie'])).not.toMatch(/flow_rt=[^;]+;[^,]*Max-Age=[1-9]/);
    expect((await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: cookieFrom(implicit) }, body: {} })).status).toBe(200);
  });

  it('refresh keeps the lifetime choice: a session-only sign-in never becomes persistent', async () => {
    const off = await h.call('POST', '/auth/login', { body: { ...creds('employee'), rememberMe: false } });
    const offRotated = await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: cookieFrom(off) }, body: {} });
    expect(offRotated.status).toBe(200);
    expect(String(offRotated.headers?.['set-cookie'])).not.toMatch(/flow_rt=[^;]+;[^,]*Max-Age=[1-9]/);

    const on = await h.call('POST', '/auth/login', { body: { ...creds('employee2'), rememberMe: true } });
    const onCookie = String(on.headers?.['set-cookie']);
    expect(onCookie).toContain('flow_rt_keep=1');
    const both = `${cookieFrom(on)}; flow_rt_keep=1`;
    const onRotated = await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: both }, body: {} });
    expect(onRotated.status).toBe(200);
    expect(String(onRotated.headers?.['set-cookie'])).toMatch(/flow_rt=[^;]+;[^,]*Max-Age=\d+/);
  });

  it('a session-only sign-in clears the remember flag left by an earlier remembered sign-in', async () => {
    const remembered = await h.call('POST', '/auth/login', { body: { ...creds('employee'), rememberMe: true } });
    expect(String(remembered.headers?.['set-cookie'])).toContain('flow_rt_keep=1');
    const fresh = await h.call('POST', '/auth/login', { body: { ...creds('employee'), rememberMe: false } });
    expect(String(fresh.headers?.['set-cookie'])).toMatch(/flow_rt_keep=;[^,]*Max-Age=0/);
  });

  it('a password change keeps the session-only lifetime instead of becoming long-lived', async () => {
    const login = await h.call('POST', '/auth/login', { body: { ...creds('employee'), rememberMe: false } });
    const changed = await h.call('POST', '/me/password', {
      token: login.body.accessToken,
      headers: { ...CSRF, cookie: cookieFrom(login) },
      body: { currentPassword: TEST_PASSWORD, newPassword: `${TEST_PASSWORD}-new` },
    });
    expect(changed.status).toBe(200);
    expect(String(changed.headers?.['set-cookie'])).not.toContain('flow_rt_keep=1');
    expect(String(changed.headers?.['set-cookie'])).toMatch(/flow_rt=[^;]+;[^,]*Path=\/api\/v1;[^,]*HttpOnly(?!.*Max-Age=[1-9])/);
    const back = await h.call('POST', '/me/password', {
      token: changed.body.accessToken,
      headers: { ...CSRF, cookie: cookieFrom(changed) },
      body: { currentPassword: `${TEST_PASSWORD}-new`, newPassword: TEST_PASSWORD },
    });
    expect(back.status).toBe(200);
  });

  it('a password change after a remember-me sign-in stays remembered, and the cookies reach /me routes', async () => {
    const login = await h.call('POST', '/auth/login', { body: { ...creds('employee'), rememberMe: true } });
    const all = String(login.headers?.['set-cookie']);
    // Scoped to the whole API so a browser sends them to /me/password and /me/sessions as well.
    expect(all).toMatch(/flow_rt=[^;]+; Path=\/api\/v1;/);
    expect(all).toMatch(/flow_rt_keep=1; Path=\/api\/v1;/);
    const cookie = `${cookieFrom(login)}; flow_rt_keep=1`;
    const changed = await h.call('POST', '/me/password', {
      token: login.body.accessToken,
      headers: { ...CSRF, cookie },
      body: { currentPassword: TEST_PASSWORD, newPassword: `${TEST_PASSWORD}-keep` },
    });
    expect(changed.status).toBe(200);
    expect(String(changed.headers?.['set-cookie'])).toContain('flow_rt_keep=1');
    expect(String(changed.headers?.['set-cookie'])).toMatch(/flow_rt=[^;]+;[^,]*Max-Age=[1-9]/);
    const back = await h.call('POST', '/me/password', {
      token: changed.body.accessToken,
      headers: { ...CSRF, cookie: cookieFrom(changed) },
      body: { currentPassword: `${TEST_PASSWORD}-keep`, newPassword: TEST_PASSWORD },
    });
    expect(back.status).toBe(200);
  });

  it('refuses refresh and logout without the CSRF header even with a valid cookie', async () => {
    const login = await h.call('POST', '/auth/login', { body: creds('gm') });
    const cookie = cookieFrom(login);
    expect((await h.call('POST', '/auth/refresh', { headers: { cookie }, body: {} })).status).toBe(403);
    expect((await h.call('POST', '/auth/logout', { headers: { cookie }, body: {} })).status).toBe(403);
    expect((await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie }, body: {} })).status).toBe(200);
  });

  it('returns 401 on refresh when no cookie is sent', async () => {
    expect((await h.call('POST', '/auth/refresh', { headers: CSRF, body: {} })).status).toBe(401);
  });

  it('blocks repeated failures from one address with the same answer as a wrong password', async () => {
    const wrong = await h.call('POST', '/auth/login', { body: creds('treasury', 'bad-password') });
    for (let i = 0; i < 3; i++) await h.call('POST', '/auth/login', { body: creds('treasury', 'bad-password') });
    const locked = await h.call('POST', '/auth/login', { body: creds('treasury') });
    expect(locked.status).toBe(401);
    expect(locked.body.error.code).toBe(wrong.body.error.code);
    const unknown = await h.call('POST', '/auth/login', { body: creds('nobody-here') });
    expect(unknown.body.error.code).toBe(wrong.body.error.code);
  });

  it('exposes health and readiness without authentication', async () => {
    expect((await h.call('GET', '/health')).status).toBe(200);
    expect((await h.call('GET', '/ready')).status).toBe(200);
  });
});
