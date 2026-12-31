import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * GET /auth/registration-options is public (the sign-up screen needs it before an account exists).
 * The screen is the administrator's door, so the answer is one flag: whether the administrator seat is
 * still unclaimed. It carries no department, factory, role or user data. It is not in the sign-in
 * budget, so many sign-up screens on one address keep working; the global per-client limit still applies.
 */
let h: Harness;

beforeAll(async () => {
  h = await startHarness({ LOGIN_RATE_LIMIT_PER_MINUTE: '3' });
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('registration options', () => {
  it('answers with the one flag the administrator door needs, and no directory data at all', async () => {
    const r = await h.call('GET', '/auth/registration-options');
    expect(r.status).toBe(200);
    expect(Object.keys(r.body as object).sort()).toEqual(['administratorAvailable']);
    expect(typeof (r.body as { administratorAvailable: unknown }).administratorAvailable).toBe('boolean');
    // No department, factory, role or account detail travels on the public answer.
    const text = JSON.stringify(r.body);
    expect(text).not.toMatch(/department|site|role|@flow\.test|password|token|employee|BNF|RNF/i);
  });

  it('is not limited by the sign-in budget (many sign-up screens on one address keep working)', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 8; i++) statuses.push((await h.call('GET', '/auth/registration-options')).status);
    expect(statuses.every((s) => s === 200)).toBe(true);
  });
});
