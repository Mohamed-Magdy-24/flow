import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * Token refresh is not behind the sign-in limit. The apps refresh on every expired access token, so with a tight
 * login-class budget a normal session must still keep refreshing, and sign-in itself must stay limited.
 */
let h: Harness;

beforeAll(async () => {
  h = await startHarness({ LOGIN_RATE_LIMIT_PER_MINUTE: '3' });
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const cookieOf = (setCookie: unknown): string => /flow_rt=([^;]+)/.exec(String(setCookie ?? ''))?.[1] ?? '';

describe('refresh rate limit', () => {
  it('a session keeps refreshing past the sign-in budget, each time with the rotated token', async () => {
    const login = await h.call('POST', '/auth/login', { body: { email: 'employee@flow.test', password: 'Correct-Horse-Battery-9' } });
    expect(login.status).toBe(200);
    let refresh = cookieOf((login.headers as Record<string, unknown>)['set-cookie']);
    expect(refresh).not.toBe('');
    for (let i = 0; i < 6; i++) {
      const r = await h.call('POST', '/auth/refresh', { headers: { 'x-requested-with': 'flow', cookie: `flow_rt=${refresh}` } });
      expect(r.status, `refresh ${i + 1}`).toBe(200);
      refresh = cookieOf((r.headers as Record<string, unknown>)['set-cookie']);
      expect(refresh).not.toBe('');
    }
  });

  it('sign-in is still limited at the configured budget', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 5; i++) {
      const r = await h.call('POST', '/auth/login', { body: { email: 'employee@flow.test', password: 'wrong-password-1' } });
      statuses.push(r.status);
    }
    expect(statuses).toContain(429);
  });
});
