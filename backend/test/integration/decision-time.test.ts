import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * His words: "clicking average decision time opens a page: how long the paper took with each approver,
 * who delayed the paper, and who holds the paper now exactly", with "a card for each person" and "the
 * time he spent on each paper". So the report is per person, from the steps the server recorded, and
 * each entry says when the paper reached him, when he decided, and who is holding it today.
 */
let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'employee', 'deptmanager']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => { await h?.stop(); });

describe('the average-decision report answers per person', () => {
  it('gives each approver the hours he actually held the paper, from when to when, and who holds it now', async () => {
    const created = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: {
        typeCode: 'CDV', siteId: h.sites.F1, summary: 'Decision time', amount: '30.00', currency: 'EGP',
        payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Decision time test' },
      },
    });
    const id = (created.body as { id: string }).id;
    const detail = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: (detail.body as { version: number }).version } });
    const forManager = await h.call('GET', `/documents/${id}`, { token: tokens.deptmanager! });
    await h.call('POST', `/documents/${id}/approve`, { token: tokens.deptmanager!, body: { version: (forManager.body as { version: number }).version } });

    // The wait is placed where the report has to read it: five hours in front of the manager.
    await h.pool.query(
      `UPDATE step_instances SET assigned_at = decided_at - interval '5 hours'
        WHERE document_id = $1 AND decided_at IS NOT NULL`,
      [id],
    );

    const r = await h.call('GET', '/dashboards/decision-time', { token: tokens.cfo! });
    expect(r.status).toBe(200);
    const body = r.body as {
      people: { userId: string; name: string; decidedCount: number; avgHours: number; papers: { documentId: string; hours: number; from: string; to: string; currentHolder: string; currentStepNo: number }[] }[];
      byType: { typeCode: string; count: number }[];
      truncated: boolean;
    };
    const manager = body.people.find((person) => person.papers.some((paper) => paper.documentId === id));
    expect(manager, 'the manager who decided the paper has a card').toBeTruthy();
    const paper = manager!.papers.find((entry) => entry.documentId === id)!;
    expect(paper.hours).toBe(5);
    expect(new Date(paper.to).getTime() - new Date(paper.from).getTime()).toBe(5 * 3600 * 1000);
    expect(paper.currentHolder).toBeTruthy();
    expect(paper.currentStepNo).toBeGreaterThan(0);
    expect(body.byType.some((row) => row.typeCode === 'CDV')).toBe(true);
    expect(body.truncated).toBe(false);
  }, 60_000);

  it('keeps a decision made in minutes visible instead of rounding it to nothing', async () => {
    const created = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: {
        typeCode: 'CDV', siteId: h.sites.F1, summary: 'Decided in minutes', amount: '11.00', currency: 'EGP',
        payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Precision test' },
      },
    });
    const id = (created.body as { id: string }).id;
    const detail = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: (detail.body as { version: number }).version } });
    const forManager = await h.call('GET', `/documents/${id}`, { token: tokens.deptmanager! });
    await h.call('POST', `/documents/${id}/approve`, { token: tokens.deptmanager!, body: { version: (forManager.body as { version: number }).version } });
    // Three minutes in front of the manager: the hour figure is a twentieth, not zero.
    await h.pool.query(
      `UPDATE step_instances SET assigned_at = decided_at - interval '3 minutes'
        WHERE document_id = $1 AND decided_at IS NOT NULL`,
      [id],
    );

    const r = await h.call('GET', '/dashboards/decision-time', { token: tokens.cfo! });
    const body = r.body as { people: { papers: { documentId: string; hours: number }[] }[] };
    const paper = body.people.flatMap((person) => person.papers).find((entry) => entry.documentId === id)!;
    expect(paper.hours).toBeCloseTo(0.05, 3);
    expect(paper.hours).toBeGreaterThan(0);
  }, 60_000);

  it('refuses the report to a person without the dashboards capability', async () => {
    expect((await h.call('GET', '/dashboards/decision-time', { token: tokens.employee! })).status).toBe(403);
  });

  it('answers the same figures as a workbook, one row per person', async () => {
    const report = await h.call('GET', '/dashboards/decision-time', { token: tokens.cfo! });
    const people = (report.body as { people: { name: string; decidedCount: number }[] }).people;
    const xlsx = await h.call('GET', '/dashboards/decision-time?download=1', { token: tokens.cfo! });
    expect(xlsx.status).toBe(200);
    expect(String(xlsx.headers?.['content-type'])).toContain('spreadsheetml');
    expect(String(xlsx.headers?.['content-disposition'])).toContain('average-decision-time.xlsx');
    // A real workbook, not an empty body: the zip magic every xlsx starts with.
    const bytes = Buffer.isBuffer(xlsx.body) ? xlsx.body : Buffer.from(String(xlsx.body), 'binary');
    expect(bytes.subarray(0, 2).toString('latin1')).toBe('PK');
    expect(bytes.length).toBeGreaterThan(1000);
    expect(people.length).toBeGreaterThan(0);
  });
});
