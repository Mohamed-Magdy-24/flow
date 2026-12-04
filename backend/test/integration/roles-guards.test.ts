import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('role changes keep CFO and GM accounts and self-changes out of reach', () => {
  it('nobody can change their own roles', async () => {
    const r = await h.call('PUT', `/users/${h.ids.cfo}/roles`, { token: tokens.cfo!, body: { roleCodes: ['standard_user'] } });
    expect(r.status).toBe(403);
  });

  it('a CFO or GM account cannot have its roles changed by the other top role holder', async () => {
    const gmTarget = await h.call('PUT', `/users/${h.ids.gm}/roles`, { token: tokens.cfo!, body: { roleCodes: ['standard_user'] } });
    expect(gmTarget.status).toBe(403);
    const cfoTarget = await h.call('PUT', `/users/${h.ids.cfo}/roles`, { token: tokens.gm!, body: { roleCodes: ['standard_user'] } });
    expect(cfoTarget.status).toBe(403);
  });

  it('access updates cannot strip roles from a CFO or GM account, so the last one stays in place', async () => {
    const r = await h.call('PUT', `/access/users/${h.ids.cfo}`, {
      token: tokens.gm!,
      body: { typeCodes: [], siteIds: [h.sites.F1], roleCodes: ['standard_user'] },
    });
    expect(r.status).toBe(403);
    const still = await h.call('GET', '/users', { token: tokens.cfo! });
    const cfo = (still.body as { items: { id: string; roleCodes: string[] }[] }).items.find((u) => u.id === h.ids.cfo)!;
    expect(cfo.roleCodes).toContain('cfo');
  });

  it('ordinary accounts can still have roles changed by the CFO', async () => {
    const users = await h.call('GET', '/users', { token: tokens.cfo! });
    const ordinary = (users.body as { items: { id: string; roleCodes: string[] }[] }).items.find(
      (u) => !u.roleCodes.includes('cfo') && !u.roleCodes.includes('gm') && u.id !== h.ids.cfo,
    )!;
    const r = await h.call('PUT', `/users/${ordinary.id}/roles`, { token: tokens.cfo!, body: { roleCodes: ['standard_user'] } });
    expect(r.status).toBe(204);
  });
});
