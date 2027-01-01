import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * His words: "it appears only to Administrator/CFO/GM, or a specific person in the department holding
 * the permission; the normal user sees only who made papers in his department."
 *
 * So the finance team keeps the year it has today, and every other signed-in person gets the people of
 * his own department and nothing else. The test places a person from a second department in the same
 * factory, so the site filter admits both and only the department can separate them.
 */
let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2', 'finance']) tokens[key] = await h.login(key);
  // The second department's person works in the same factory as the first, so the factory is no longer
  // what separates them.
  await h.pool.query(
    `INSERT INTO user_sites (user_id, site_id)
     SELECT u.id, (SELECT id FROM sites WHERE code = $2) FROM users u WHERE u.full_name = $1
     ON CONFLICT DO NOTHING`,
    ['Omar Employee', 'BNF'],
  );
  // A paper from the first department, so the list has a real figure to show beside a name.
  const created = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Raised by the first department', amount: '12.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Monitoring scope' } },
  });
  expect(created.status, 'creating a paper as the first department').toBe(201);
  await h.call('POST', `/documents/${(created.body as { id: string }).id}/submit`, { token: tokens.employee!, body: { version: (created.body as { version: number }).version } });
}, 180_000);
afterAll(async () => { await h?.stop(); });

type Body = { scope: 'all' | 'department'; items: { fullName: string; departmentNameEn: string | null; counts: { raised: number } }[] };
const names = (body: Body) => body.items.map((row) => row.fullName);

describe('who may see whom in per-person monitoring', () => {
  it('gives a normal user the people of his own department only', async () => {
    const r = await h.call('GET', '/monitoring/people?year=' + new Date().getFullYear(), { token: tokens.employee! });
    expect(r.status).toBe(200);
    const body = r.body as Body;
    expect(body.scope).toBe('department');
    expect(names(body)).toContain('Hana Employee');
    // The second department's people work in the same factory and are still not in his list: the
    // department is what separates them, not the factory.
    expect(names(body)).not.toContain('Omar Employee');
    expect(names(body)).not.toContain('Mona Department Manager');
  });

  it('lists the papers behind a measure, and refuses a measure it does not know', async () => {
    const raised = await h.call('GET', `/monitoring/papers?year=${new Date().getFullYear()}&measure=raised`, { token: tokens.employee! });
    expect(raised.status).toBe(200);
    const items = (raised.body as { items: { number: string | null; typeCode: string; personName: string }[] }).items;
    expect(items.length).toBeGreaterThan(0);
    // The narrow view lists its own department's papers and nobody else's.
    expect(items.some((paper) => paper.personName === 'Hana Employee')).toBe(true);
    expect(items.every((paper) => paper.personName !== 'Omar Employee')).toBe(true);

    expect((await h.call('GET', `/monitoring/papers?year=${new Date().getFullYear()}&measure=everyone`, { token: tokens.employee! })).status).toBe(422);
  });

  it('gives the finance team every person it may see, in the same year', async () => {
    const r = await h.call('GET', '/monitoring/people?year=' + new Date().getFullYear(), { token: tokens.finance! });
    expect(r.status).toBe(200);
    const body = r.body as Body;
    expect(body.scope).toBe('all');
    expect(names(body)).toContain('Omar Employee');
    expect(names(body)).toContain('Hana Employee');
  });
});
