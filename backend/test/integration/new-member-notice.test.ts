import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'deptmanager', 'accountant', 'employee']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => { await h?.stop(); });

const setOv = async (userKey: string, overrides: unknown[]) => {
  const r = await h.call('PUT', `/access/users/${h.ids[userKey]}/capabilities`, { token: tokens.cfo!, body: { overrides } });
  if (r.status !== 202) return r;
  const approved = await h.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} });
  return { ...r, status: approved.status === 200 ? 204 : approved.status };
};

/**
 * His section 15: "A new user in the department: a welcome notification with the new member's name and
 * department, and clicking opens his profile". The people already in that department are told; nobody
 * outside it is, and the notice carries the name and the department so it can open the profile.
 */
describe('a new member is announced to the department', () => {
  it('notifies the department and nobody else, naming the person and the department', async () => {
    const dept = await h.pool.query('SELECT id, site_id FROM departments ORDER BY id LIMIT 1');
    const departmentId = dept.rows[0]!.id as string;
    const siteId = dept.rows[0]!.site_id as string;
    const mates = await h.pool.query("SELECT id FROM users WHERE department_id = $1 AND status = 'active'", [departmentId]);
    const outsider = await h.pool.query('SELECT id FROM users WHERE (department_id IS NULL OR department_id <> $1) AND status = $2 LIMIT 1', [departmentId, 'active']);
    expect(mates.rows.length).toBeGreaterThan(0);
    expect(outsider.rows[0]?.id).toBeTruthy();

    const email = `newmember-${Date.now()}@flow.test`;
    const created = await h.call('POST', '/users', {
      token: tokens.cfo!,
      body: { email, fullName: 'Nour New Member', password: 'Correct-Horse-Battery-9', departmentId, siteIds: [siteId], roleCodes: ['standard_user'] },
    });
    expect([201, 202]).toContain(created.status);
    if (created.status === 202) {
      const approved = await h.call('POST', `/privilege-changes/${created.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} });
      expect(approved.status).toBe(200);
    }

    const told = await h.pool.query("SELECT user_id, payload FROM notifications WHERE event = 'new_member' AND payload->>'name' = 'Nour New Member'");
    const recipients = told.rows.map((r) => r.user_id as string);
    for (const mate of mates.rows) expect(recipients).toContain(mate.id as string);
    expect(recipients).not.toContain(outsider.rows[0]!.id as string);
    const payload = told.rows[0]?.payload as { departmentName?: string; userId?: string } | undefined;
    expect(payload?.departmentName).toBeTruthy();
    expect(payload?.userId).toBeTruthy();
  });
});

void setOv;
