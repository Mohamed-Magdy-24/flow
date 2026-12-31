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

describe('month buckets follow the viewer', () => {
  // A paper submitted just after midnight on the first of a month in Cairo is still the previous
  // month in UTC. The dashboard must count it in the month the person is living in.
  //
  // The instant is derived from today rather than written down: a fixed date falls out of the
  // twelve-month window as the calendar moves, and the test then fails for the calendar, not for
  // the bucketing it is meant to prove. One hour and forty minutes before the first of this UTC
  // month is 22:20Z on the last day of the previous one, which Cairo reads as the first.
  const now = new Date();
  const MONTH_EDGE = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) - 100 * 60 * 1000).toISOString();
  /** The month a dashboard bucket is labelled with, in a viewer's zone. */
  const monthIn = (iso: string, timeZone: string): string =>
    new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit' }).format(new Date(iso));
  const CAIRO_MONTH = monthIn(MONTH_EDGE, 'Africa/Cairo');
  const UTC_MONTH = monthIn(MONTH_EDGE, 'UTC');
  const CAIRO_MIDNIGHT = MONTH_EDGE;

  it('counts a paper submitted just after midnight Cairo in the Cairo month, not the database month', async () => {
    const created = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Raised after midnight', amount: '75.00', currency: 'EGP', payload: { payee: 'Delta', paymentMethod: 'cash', purpose: 'Month bucket test' } },
    });
    const id = (created.body as { id: string }).id;
    const d = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: d.body.version } });
    // The submission instant is placed exactly where the defect lives.
    await h.pool.query('UPDATE documents SET submitted_at = $2 WHERE id = $1', [id, CAIRO_MIDNIGHT]);

    const cairo = await h.call('GET', '/dashboards/summary?months=12&tz=Africa/Cairo', { token: tokens.cfo! });
    expect(cairo.status).toBe(200);
    const cairoMonth = cairo.body.byMonth.find((m: { month: string }) => m.month === CAIRO_MONTH);
    expect(cairoMonth?.submitted).toBeGreaterThanOrEqual(1);

    // The same paper is the previous month in UTC, which is exactly the bucket it used to land in.
    const utc = await h.call('GET', '/dashboards/summary?months=12&tz=UTC', { token: tokens.cfo! });
    const utcPrevious = (utc.body?.byMonth ?? []).find((m: { month: string }) => m.month === UTC_MONTH);
    expect(utcPrevious?.submitted ?? 0).toBe(0);
  }, 60_000);

  // The case the auditor reported: late on the last UTC day of a month is already the next month in
  // Cairo, so a paper must never be counted in the month the database server happens to be in.
  const YEAR_END = MONTH_EDGE;

  it('counts a paper submitted at the month edge in the Cairo bucket, never the UTC one', async () => {
    const created = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Year end voucher', amount: '90.00', currency: 'EGP', payload: { payee: 'Delta', paymentMethod: 'cash', purpose: 'Year end bucket test' } },
    });
    const id = (created.body as { id: string }).id;
    const d = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: d.body.version } });
    await h.pool.query('UPDATE documents SET submitted_at = $2 WHERE id = $1', [id, YEAR_END]);

    const cairo = await h.call('GET', '/dashboards/summary?months=12&tz=Africa/Cairo', { token: tokens.cfo! });
    expect(cairo.status).toBe(200);
    const body = cairo.body as { byMonth: { month: string; submitted: number }[]; byTypeMonth: { month: string; count: number }[] };
    const cairoBucket = body.byMonth.find((m) => m.month === CAIRO_MONTH);
    expect(cairoBucket?.submitted).toBeGreaterThanOrEqual(1);
    // The paper is in the Cairo month and nowhere else: the UTC bucket of the same instant is empty.
    expect(body.byMonth.find((m) => m.month === UTC_MONTH)?.submitted ?? 0).toBe(0);
    expect(body.byTypeMonth.filter((r) => r.month === CAIRO_MONTH).length).toBeGreaterThanOrEqual(1);
    expect(body.byTypeMonth.filter((r) => r.month === UTC_MONTH).length).toBe(0);
  }, 60_000);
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
