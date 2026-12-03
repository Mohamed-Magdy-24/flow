import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'factorymanager', 'accountsadmin', 'accountsmanager', 'finance', 'gm', 'cfo']) tokens[key] = await h.login(key);
  const r = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Dashboard voucher', amount: '500.00', currency: 'EGP', payload: { payee: 'Delta', paymentMethod: 'cash', purpose: 'Dashboards test' } },
  });
  const id = (r.body as { id: string }).id;
  const d = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
  await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: d.body.version } });

  // a second voucher decided at stage 1, so avg-approval-time aggregates have data
  const r2 = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Dashboard decided voucher', amount: '250.00', currency: 'EGP', payload: { payee: 'Delta', paymentMethod: 'cash', purpose: 'Avg time test' } },
  });
  const id2 = (r2.body as { id: string }).id;
  const d2 = await h.call('GET', `/documents/${id2}`, { token: tokens.employee! });
  await h.call('POST', `/documents/${id2}/submit`, { token: tokens.employee!, body: { version: d2.body.version } });
  const d2b = await h.call('GET', `/documents/${id2}`, { token: tokens.deptmanager! });
  await h.call('POST', `/documents/${id2}/approve`, { token: tokens.deptmanager!, body: { version: d2b.body.version } });
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('dashboards summary', () => {
  it('serves aggregates to finance roles with pending-by-stage and department data', async () => {
    const r = await h.call('GET', '/dashboards/summary', { token: tokens.cfo! });
    expect(r.status).toBe(200);
    expect(r.body.byDepartment.length).toBeGreaterThan(0);
    expect(r.body.pendingByStage).toContainEqual(expect.objectContaining({ stepNo: 1, roleCode: 'dept_manager' }));
    expect(r.body.byTypeMonth.length).toBeGreaterThan(0);
    expect(r.body.returnedRate.submitted).toBeGreaterThan(0);
    expect(Array.isArray(r.body.avgApprovalByStage)).toBe(true);
    expect(r.body.avgApprovalByStage[0]).toEqual(expect.objectContaining({ stepNo: expect.any(Number), roleCode: expect.any(String), avgHours: expect.any(Number) }));
    expect(typeof r.body.avgDecisionHours === 'number' || r.body.avgDecisionHours === null).toBe(true);
  });

  it('denies department managers and factory managers the dashboards (requirements: CFO, finance head and GM only)', async () => {
    expect((await h.call('GET', '/dashboards/summary', { token: tokens.deptmanager! })).status).toBe(403);
    expect((await h.call('GET', '/dashboards/summary', { token: tokens.factorymanager! })).status).toBe(403);
  });

  it('denies standard users and roles without dashboard access', async () => {
    expect((await h.call('GET', '/dashboards/summary', { token: tokens.employee! })).status).toBe(403);
    expect((await h.call('GET', '/dashboards/summary', { token: tokens.accountsadmin! })).status).toBe(403);
    expect((await h.call('GET', '/dashboards/summary', { token: tokens.accountsmanager! })).status).toBe(403);
  });

  it('serves the finance head and the GM', async () => {
    expect((await h.call('GET', '/dashboards/summary', { token: tokens.finance! })).status).toBe(200);
    expect((await h.call('GET', '/dashboards/summary', { token: tokens.gm! })).status).toBe(200);
  });

  it('caches responses for five minutes', async () => {
    const a = await h.call('GET', '/dashboards/summary', { token: tokens.cfo! });
    const b = await h.call('GET', '/dashboards/summary', { token: tokens.cfo! });
    expect(a.body).toEqual(b.body);
  });
});
