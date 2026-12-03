import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, TEST_PASSWORD, type Harness } from './harness.js';

let h: Harness;

beforeAll(async () => {
  h = await startHarness();
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const EMAIL = 'employee@flow.test';
const NEW_PASSWORD = 'Brand-New-Pass-42';
const CSRF = { 'x-requested-with': 'flow' };
const cookieFrom = (r: { headers?: Record<string, unknown> }): string => String(r.headers?.['set-cookie']).split(';')[0] ?? '';
const signIn = async (password: string) => {
  const r = await h.call('POST', '/auth/login', { body: { email: EMAIL, password } });
  return { status: r.status, token: r.body.accessToken as string, cookie: cookieFrom(r) };
};

describe('account security', () => {
  it('refuses a password change when the current password is wrong', async () => {
    const s = await signIn(TEST_PASSWORD);
    const r = await h.call('POST', '/me/password', { token: s.token, body: { currentPassword: 'not-the-password', newPassword: NEW_PASSWORD } });
    expect(r.status).toBe(422);
    expect((await signIn(TEST_PASSWORD)).status).toBe(200);
  });

  it('changes the password, signs this device in again and ends the old sessions', async () => {
    const old = await signIn(TEST_PASSWORD);
    const r = await h.call('POST', '/me/password', { token: old.token, body: { currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD } });
    expect(r.status).toBe(200);
    expect(r.body.accessToken).toBeTruthy();
    expect(cookieFrom(r)).toMatch(/^flow_rt=/);
    expect((await signIn(TEST_PASSWORD)).status).toBe(401);
    const refreshedOld = await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: old.cookie } });
    expect(refreshedOld.status).toBe(401);
    expect((await signIn(NEW_PASSWORD)).status).toBe(200);
  });

  it('lists sessions, ends all others, and ends one chosen session', async () => {
    const a = await signIn(NEW_PASSWORD);
    const b = await signIn(NEW_PASSWORD);
    const c = await signIn(NEW_PASSWORD);
    const list = await h.call('GET', '/me/sessions', { token: a.token, headers: { cookie: a.cookie } });
    expect(list.status).toBe(200);
    expect(list.body.items.length).toBeGreaterThanOrEqual(3);
    expect(list.body.items.filter((i: { current: boolean }) => i.current)).toHaveLength(1);

    const others = await h.call('POST', '/me/sessions/revoke-others', { token: a.token, headers: { ...CSRF, cookie: a.cookie } });
    expect(others.status).toBe(204);
    expect((await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: b.cookie } })).status).toBe(401);
    expect((await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: c.cookie } })).status).toBe(401);

    const again = await signIn(NEW_PASSWORD);
    const after = await h.call('GET', '/me/sessions', { token: a.token, headers: { cookie: a.cookie } });
    const chosen = after.body.items.find((i: { current: boolean }) => !i.current);
    expect(chosen).toBeTruthy();
    const ended = await h.call('DELETE', `/me/sessions/${chosen.id}`, { token: a.token });
    expect(ended.status).toBe(204);
    const sessionsLeft = await h.call('GET', '/me/sessions', { token: a.token, headers: { cookie: a.cookie } });
    expect(sessionsLeft.body.items.map((i: { id: string }) => i.id)).not.toContain(chosen.id);
    expect(again.status).toBe(200);
    expect((await h.call('GET', '/me', { token: a.token })).status).toBe(200);
  });

  it('rejects an unknown session id and records the password change in the audit log', async () => {
    const s = await signIn(NEW_PASSWORD);
    const bad = await h.call('DELETE', '/me/sessions/not-a-uuid', { token: s.token });
    expect(bad.status).toBe(422);
    const cfo = await h.call('POST', '/auth/login', { body: { email: 'cfo@flow.test', password: TEST_PASSWORD } });
    const audit = await h.call('GET', '/audit-log', { token: cfo.body.accessToken });
    expect(audit.status).toBe(200);
    expect(JSON.stringify(audit.body)).toContain('change_password');
    expect(JSON.stringify(audit.body)).not.toContain(NEW_PASSWORD);
  });

  it('the GM sees the same factories as the CFO', async () => {
    const login = async (email: string) => (await h.call('POST', '/auth/login', { body: { email, password: TEST_PASSWORD } })).body.accessToken as string;
    const cfo = await h.call('GET', '/sites', { token: await login('cfo@flow.test') });
    const gm = await h.call('GET', '/sites', { token: await login('gm@flow.test') });
    expect(cfo.body.items.length).toBeGreaterThanOrEqual(2);
    expect(gm.body.items.map((i: { code: string }) => i.code).sort()).toEqual(cfo.body.items.map((i: { code: string }) => i.code).sort());
  });
});
