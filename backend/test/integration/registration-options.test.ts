import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * GET /auth/registration-options is public (the sign-up screen needs it before an account exists).
 * It must stay minimal: department ids/names and factory codes only. It is not in the sign-in budget, so many sign-up
 * screens on one address keep working; the global per-client limit still applies.
 */
let h: Harness;

beforeAll(async () => {
  h = await startHarness({ LOGIN_RATE_LIMIT_PER_MINUTE: '3' });
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('registration options', () => {
  it('returns only department ids, names and factory codes, with no counts or user data', async () => {
    const r = await h.call('GET', '/auth/registration-options');
    expect(r.status).toBe(200);
    expect(Object.keys(r.body as object)).toEqual(['departments']);
    const rows = (r.body as { departments: Record<string, unknown>[] }).departments;
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(Object.keys(row).sort()).toEqual(['id', 'nameAr', 'nameEn', 'siteCode']);
      expect(typeof row.nameEn).toBe('string');
      expect(['F1', 'F2']).toContain(row.siteCode);
    }
    const text = JSON.stringify(r.body);
    expect(text).not.toMatch(/@flow\.test|employee|manager|total|count|users/i);
  });

  it('is not limited by the sign-in budget (many sign-up screens on one address keep working)', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 8; i++) statuses.push((await h.call('GET', '/auth/registration-options')).status);
    expect(statuses.every((s) => s === 200)).toBe(true);
  });
});
