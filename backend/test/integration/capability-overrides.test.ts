import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'finance', 'employee']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

// Maker-checker: an expanding override waits (202); the other top approver checks it.
const put = async (userKey: string, token: string, overrides: unknown[]) => {
  const r = await h.call('PUT', `/access/users/${h.ids[userKey]}/capabilities`, { token, body: { overrides } });
  if (r.status !== 202) return r;
  const checker = token === tokens.cfo ? tokens.gm! : tokens.cfo!;
  const approved = await h.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: checker, body: {} });
  return { ...r, status: approved.status === 200 ? 204 : approved.status };
};

describe('per-user capability overrides', () => {
  it('an allow gives an employee a capability their roles lack, and a deny takes one away', async () => {
    expect((await h.call('GET', '/dashboards/summary', { token: tokens.employee! })).status).toBe(403);
    expect((await put('employee', tokens.cfo!, [{ key: 'reports.dashboards', effect: 'allow' }])).status).toBe(204);
    expect((await h.call('GET', '/dashboards/summary', { token: tokens.employee! })).status).toBe(200);
    const me = await h.call('GET', '/me', { token: tokens.employee! });
    expect(me.body.effective.dashboards).toBe(true);
    const list = await h.call('GET', `/access/users/${h.ids.employee}/capabilities`, { token: tokens.gm! });
    expect(list.body.overrides).toEqual([{ key: 'reports.dashboards', effect: 'allow', siteId: null, departmentId: null, expiresAt: null }]);

    expect((await h.call('GET', '/dashboards/summary', { token: tokens.finance! })).status).toBe(200);
    expect((await put('finance', tokens.gm!, [{ key: 'reports.dashboards', effect: 'deny' }])).status).toBe(204);
    expect((await h.call('GET', '/dashboards/summary', { token: tokens.finance! })).status).toBe(403);
    // clearing the overrides restores the position defaults
    expect((await put('finance', tokens.cfo!, [])).status).toBe(204);
    expect((await h.call('GET', '/dashboards/summary', { token: tokens.finance! })).status).toBe(200);
  });

  it('only CFO and GM can set overrides, never on themselves or on CFO/GM accounts, and only for enforced capabilities', async () => {
    const o = [{ key: 'reports.dashboards', effect: 'allow' }];
    expect((await put('employee', tokens.finance!, o)).status).toBe(403);
    expect((await put('employee', tokens.employee!, o)).status).toBe(403);
    expect((await put('cfo', tokens.cfo!, o)).status).toBe(403);
    expect((await put('gm', tokens.cfo!, [{ key: 'admin.audit', effect: 'deny' }])).status).toBe(403);
    expect((await put('employee', tokens.cfo!, [{ key: 'visibility.pipeline', effect: 'allow' }])).status).toBe(204);
    expect((await put('employee', tokens.cfo!, [])).status).toBe(204);
    expect((await put('employee', tokens.cfo!, [{ key: 'nope', effect: 'allow' }])).status).toBe(422);
    expect((await h.call('GET', `/access/users/${h.ids.employee}/capabilities`, { token: tokens.finance! })).status).toBe(403);
  });
});
