import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2', 'deptmanager', 'cfo', 'accountant']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => { await h?.stop(); });

/**
 * His section 15: the new-member notice opens the person's profile - name, ID and department. The
 * profile shows the facts the system holds, and the monitoring figures only to a viewer who may open
 * the monitoring screen; the profile must not become a way around that screen.
 */
describe('a colleague\'s profile', () => {
  it('gives the facts to someone who shares a location, and no figures without the monitoring right', async () => {
    const r = await h.call('GET', `/people/${h.ids.deptmanager}`, { token: tokens.employee! });
    expect(r.status).toBe(200);
    const body = r.body as { fullName: string; publicId: string; departmentNameEn: string | null; figures: unknown };
    expect(body.fullName).toBe('Dina Department Manager');
    expect(body.publicId).toBeTruthy();
    expect(body.departmentNameEn).toBeTruthy();
    expect(body.figures).toBeNull();
  });

  it('attaches the figures for an account that holds the monitoring right', async () => {
    const r = await h.call('GET', `/people/${h.ids.deptmanager}`, { token: tokens.cfo! });
    expect(r.status).toBe(200);
    expect((r.body as { figures: { counts: unknown } | null }).figures).not.toBeNull();
  });

  it('refuses a person in another location who may not administer or monitor', async () => {
    const r = await h.call('GET', `/people/${h.ids.employee2}`, { token: tokens.employee! });
    expect([403, 404]).toContain(r.status);
  });
});
