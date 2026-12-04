import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * "Where is it now" (the holder names shown in the document header) is only returned to accounts with tracking.view.
 * Other viewers, including the person who is the current step holder, get no `where` block and no holder names from it.
 */
let h: Harness;
const tok: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const k of ['employee', 'deptmanager', 'finance']) tok[k] = await h.login(k);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('document header tracking gate', () => {
  it('returns where/holders only to accounts with tracking.view', async () => {
    const r = await h.call('POST', '/documents', {
      token: tok.employee!,
      body: { typeCode: 'PR', siteId: h.sites.F1, summary: 'Tracking gate check', amount: null, currency: null, payload: { description: 'Gaskets', requiredBy: '2026-12-20' } },
    });
    const id = (r.body as { id: string }).id;
    const d = await h.call('GET', `/documents/${id}`, { token: tok.employee! });
    const s = await h.call('POST', `/documents/${id}/submit`, { token: tok.employee!, body: { version: (d.body as { version: number }).version } });
    expect(s.status).toBe(204);

    const asEmployee = await h.call('GET', `/documents/${id}`, { token: tok.employee! });
    expect((asEmployee.body as { where: unknown }).where).toBeNull();

    // the department manager is the pending holder but has no tracking.view: no header names from `where`
    const asHolder = await h.call('GET', `/documents/${id}`, { token: tok.deptmanager! });
    expect(asHolder.status).toBe(200);
    expect((asHolder.body as { where: unknown }).where).toBeNull();

    const asFinance = await h.call('GET', `/documents/${id}`, { token: tok.finance! });
    const where = (asFinance.body as { where: { holders: { name: string }[]; roleCode: string } | null }).where;
    expect(where).not.toBeNull();
    expect(where!.roleCode).toBe('dept_manager');
    expect(where!.holders.map((x) => x.name)).toContain('Dina Department Manager');
  });
});
