import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(async () => h.stop());

describe('dashboard summary under concurrent first requests', () => {
  it('computes a scope once and shares the result', async () => {
    const token = await h.login('cfo');
    const spy = vi.spyOn(h.pool, 'query');
    const replies = await Promise.all(Array.from({ length: 8 }, () => h.call('GET', '/dashboards/summary', { token })));
    const aggregateQueries = spy.mock.calls.filter(([sql]) => typeof sql === 'string' && sql.includes('FROM documents d')).length;
    spy.mockRestore();
    expect(replies.every((r) => r.status === 200)).toBe(true);
    expect(aggregateQueries).toBeLessThanOrEqual(6);
    expect(new Set(replies.map((r) => JSON.stringify(r.body))).size).toBe(1);
  });
});
