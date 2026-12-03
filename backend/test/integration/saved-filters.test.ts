import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('saved filters', () => {
  it('creates, lists and deletes a named filter set per user', async () => {
    const r = await h.call('POST', '/saved-filters', { token: tokens.employee!, body: { name: 'Waiting PCVs', params: { status: 'IN_REVIEW', type: 'PCV', sort: 'waiting' } } });
    expect(r.status).toBe(201);
    const created = r.body as { id: string; name: string; params: Record<string, string> };
    expect(created.params).toEqual({ status: 'IN_REVIEW', type: 'PCV', sort: 'waiting' });

    const list = await h.call('GET', '/saved-filters', { token: tokens.employee! });
    expect((list.body as { items: unknown[] }).items).toHaveLength(1);

    // another user does not see it
    const other = await h.call('GET', '/saved-filters', { token: tokens.employee2! });
    expect((other.body as { items: unknown[] }).items).toHaveLength(0);

    // and cannot delete it
    expect((await h.call('DELETE', `/saved-filters/${created.id}`, { token: tokens.employee2! })).status).toBe(404);

    expect((await h.call('DELETE', `/saved-filters/${created.id}`, { token: tokens.employee! })).status).toBe(204);
    const after = await h.call('GET', '/saved-filters', { token: tokens.employee! });
    expect((after.body as { items: unknown[] }).items).toHaveLength(0);
  });

  it('rejects bad input', async () => {
    expect((await h.call('POST', '/saved-filters', { token: tokens.employee!, body: { name: '', params: {} } })).status).toBe(422);
    expect((await h.call('POST', '/saved-filters', { token: tokens.employee!, body: { name: 'X', params: { sort: 'nonsense' } } })).status).toBe(422);
    expect((await h.call('POST', '/saved-filters', { token: tokens.employee!, body: { name: 'X', params: {}, extra: true } })).status).toBe(422);
  });
});
