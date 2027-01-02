import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, TEST_PASSWORD, type Harness } from './harness.js';

/**
 * His 11.1: one session at a time, proved end to end. Signing in elsewhere ends the other session,
 * and turning the switch on ends the others that are already open. The proof has to be the refresh
 * token itself, not the access token: an access token lives fifteen minutes and would pass anyway,
 * while the refresh token is what keeps a session alive.
 */
let h: Harness;
const CSRF = { 'x-requested-with': 'flow' };
const DOMAIN = 'flow.test';

beforeAll(async () => {
  h = await startHarness();
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

interface Session {
  accessToken: string;
  refreshCookie: string;
}

/** A sign-in as a device would do it: the cookie is the session, the token only opens doors. */
const signIn = async (key: string): Promise<Session> => {
  const r = await h.call('POST', '/auth/login', { body: { email: `${key}@${DOMAIN}`, password: TEST_PASSWORD } });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  const cookies = String(r.headers?.['set-cookie'] ?? '');
  const match = /flow_rt=([^;]+)/.exec(cookies);
  expect(match, `no refresh cookie in ${cookies}`).toBeTruthy();
  return { accessToken: (r.body as { accessToken: string }).accessToken, refreshCookie: `flow_rt=${match![1]}` };
};

/** A refresh rotates the cookie, so the session keeps the new one: an old cookie is dead by rotation,
 *  and a test that reused it would prove rotation instead of the rule it is checking. */
const refresh = async (session: Session) => {
  const r = await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: session.refreshCookie } });
  const rotated = /flow_rt=([^;]+)/.exec(String(r.headers?.['set-cookie'] ?? ''));
  if (rotated) session.refreshCookie = `flow_rt=${rotated[1]}`;
  return r;
};

const setSingleSession = (session: Session, enabled: boolean) =>
  h.call('PUT', '/me/single-session', { token: session.accessToken, body: { enabled } });

describe('one session at a time', () => {
  it('ends the other session when the same account signs in somewhere else', async () => {
    const first = await signIn('employee');
    expect((await setSingleSession(first, false)).status).toBe(200);
    expect((await setSingleSession(first, true)).status).toBe(200);
    // The device that turned it on keeps its own session.
    expect((await refresh(first)).status).toBe(200);
    const second = await signIn('employee');
    // The first device is now signed out, and cannot talk its way back in with its refresh token.
    expect((await refresh(first)).status).toBe(401);
    expect((await refresh(second)).status).toBe(200);
    await setSingleSession(second, false);
  });

  it('ends the sessions already open when the switch is turned on', async () => {
    // The switch is per account and the harness keeps one account, so each test states the state it needs.
    const setup = await signIn('employee');
    expect((await setSingleSession(setup, false)).status).toBe(200);
    const phone = await signIn('employee');
    const laptop = await signIn('employee');
    // With the switch off, both devices keep working: that is the default and it has to stay.
    expect((await refresh(phone)).status).toBe(200);
    expect((await refresh(laptop)).status).toBe(200);
    expect((await setSingleSession(laptop, true)).status).toBe(200);
    expect((await refresh(phone)).status).toBe(401);
    expect((await refresh(laptop)).status).toBe(200);
    await setSingleSession(laptop, false);
  });

  it('says which way the switch is set, so a screen never guesses', async () => {
    const session = await signIn('employee');
    await setSingleSession(session, false);
    const off = await h.call('GET', '/me/single-session', { token: session.accessToken });
    expect(off.status).toBe(200);
    expect((off.body as { enabled: boolean }).enabled).toBe(false);
    await setSingleSession(session, true);
    const on = await h.call('GET', '/me/single-session', { token: session.accessToken });
    expect((on.body as { enabled: boolean }).enabled).toBe(true);
    await setSingleSession(session, false);
  });
});
