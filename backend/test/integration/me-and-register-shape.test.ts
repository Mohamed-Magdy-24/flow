import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;

beforeAll(async () => {
  h = await startHarness();
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('the profile only lists what this account can use', () => {
  it('limits the role-to-action map to the account roles and hides the capability list from non-managers', async () => {
    const token = await h.login('employee');
    const me = await h.call('GET', '/me', { token });
    expect(me.status).toBe(200);
    const roles: string[] = me.body.roles;
    for (const allowed of Object.values(me.body.actions as Record<string, string[]>)) {
      for (const r of allowed) expect(roles).toContain(r);
    }
    expect(me.body.catalog.capabilities).toEqual([]);
    expect(me.body.catalog.roles.length).toBeGreaterThan(0);
  });

  it('keeps the capability list for the CFO', async () => {
    const token = await h.login('cfo');
    const me = await h.call('GET', '/me', { token });
    expect(me.body.catalog.capabilities.length).toBeGreaterThan(0);
  });
});
