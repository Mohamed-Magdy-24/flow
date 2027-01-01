import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/*
 * His words: "'Submitted in the last 6 months' is not understood - what is meant is what finished and
 * was accepted, and clicking shows everything approved, with a filter inside it instead of a fixed
 * last 6 months." So the counter that replaced it must count accepted papers wherever they sit in
 * time, while the monthly plot keeps its own window.
 */

let h: Harness;
let cfo = '';
let employee = '';
let siteId = '';
let oldPaperId = '';

beforeAll(async () => {
  h = await startHarness();
  cfo = await h.login('cfo');
  employee = await h.login('employee');
  siteId = h.sites.F1;
  const created = await h.call('POST', '/documents', {
    token: employee,
    body: {
      typeCode: 'CDV', siteId, summary: 'Accepted long ago', amount: '410.00', currency: 'EGP',
      payload: { payee: 'Delta', paymentMethod: 'cash', purpose: 'Accepted counter test' },
    },
  });
  oldPaperId = (created.body as { id: string }).id;
  const detail = await h.call('GET', `/documents/${oldPaperId}`, { token: employee });
  await h.call('POST', `/documents/${oldPaperId}/submit`, {
    token: employee, body: { version: (detail.body as { version: number }).version },
  });
  // The acceptance is placed where the old window cannot see it: finished, and thirty months back.
  await h.pool.query(
    `UPDATE documents SET status = 'APPROVED', submitted_at = now() - interval '30 months',
     updated_at = now() - interval '30 months' WHERE id = $1`,
    [oldPaperId],
  );
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('the accepted counter is not a six-month window', () => {
  it('counts a paper accepted thirty months ago that the monthly plot leaves out', async () => {
    const r = await h.call('GET', '/dashboards/summary?months=6', { token: cfo });
    expect(r.status).toBe(200);
    const body = r.body as { accepted: number; byMonth: { month: string }[] };
    expect(body.accepted).toBeGreaterThanOrEqual(1);
    const oldMonth = new Date(Date.now() - 30 * 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 7);
    expect(body.byMonth.some((row) => row.month === oldMonth)).toBe(false);
  }, 60_000);

  it('counts only papers that finished and were accepted, never a draft or a waiting one', async () => {
    const before = (await h.call('GET', '/dashboards/summary', { token: cfo })).body as { accepted: number };
    const created = await h.call('POST', '/documents', {
      token: employee,
      body: {
        typeCode: 'CDV', siteId, summary: 'Still a draft', amount: '55.00', currency: 'EGP',
        payload: { payee: 'Delta', paymentMethod: 'cash', purpose: 'Accepted counter test' },
      },
    });
    const draftId = (created.body as { id: string }).id;
    const detail = await h.call('GET', `/documents/${draftId}`, { token: employee });
    await h.call('POST', `/documents/${draftId}/submit`, {
      token: employee, body: { version: (detail.body as { version: number }).version },
    });
    const after = (await h.call('GET', '/dashboards/summary', { token: cfo })).body as { accepted: number };
    expect(after.accepted).toBe(before.accepted);
  }, 60_000);
});
