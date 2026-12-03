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
    const first = login.body.refreshToken;
    const rotated = await h.call('POST', '/auth/refresh', { body: { refreshToken: first } });
    expect(rotated.status).toBe(200);
    expect((await h.call('POST', '/auth/refresh', { body: { refreshToken: first } })).status).toBe(401);
    expect((await h.call('POST', '/auth/refresh', { body: { refreshToken: rotated.body.refreshToken } })).status).toBe(401);
  });

  it('logout revokes the session', async () => {
    const login = await h.call('POST', '/auth/login', { body: creds('employee2') });
    expect((await h.call('POST', '/auth/logout', { body: { refreshToken: login.body.refreshToken } })).status).toBe(204);
    expect((await h.call('POST', '/auth/refresh', { body: { refreshToken: login.body.refreshToken } })).status).toBe(401);
  });

  it('locks the account after repeated failures', async () => {
    for (let i = 0; i < 3; i++) await h.call('POST', '/auth/login', { body: creds('treasury', 'bad-password') });
    const locked = await h.call('POST', '/auth/login', { body: creds('treasury') });
    expect(locked.status).toBe(423);
  });

  it('exposes health and readiness without authentication', async () => {
    expect((await h.call('GET', '/health')).status).toBe(200);
    expect((await h.call('GET', '/ready')).status).toBe(200);
  });
});
