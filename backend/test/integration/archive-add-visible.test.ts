import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * His words: "Magdy added a record in the test and the record did not appear; the page still says
 * 'Nothing in the archive yet'". The archive page shows that sentence only when the list it asked for
 * came back empty, so the question is whether a record added by an administrator is in the list the
 * page asks for - the same person, no filters, right after the add.
 */
let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'accountsadmin', 'accountant']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => { await h?.stop(); });

const create = (token: string, title: string) =>
  h.call('POST', '/archive/items', { token, body: { siteId: h.sites.F1, typeCode: 'CDV', title, docDate: '2026-12-20' } });

const list = (token: string, query = '') => h.call('GET', `/archive/items${query}`, { token });

describe('a record added to the archive is in the list the page asks for', () => {
  it('shows the administrator his own record immediately, with no filters', async () => {
    const made = await create(tokens.cfo!, 'A record the CFO added');
    expect(made.status).toBe(201);
    const after = await list(tokens.cfo!);
    expect(after.status).toBe(200);
    const titles = (after.body as { items: { title: string }[] }).items.map((i) => i.title);
    expect(titles).toContain('A record the CFO added');
  });

  it('shows the accountant a record an administrator added in his own location', async () => {
    const made = await create(tokens.cfo!, 'A record for the accountant to see');
    expect(made.status).toBe(201);
    const after = await list(tokens.accountant!);
    expect(after.status).toBe(200);
    const titles = (after.body as { items: { title: string }[] }).items.map((i) => i.title);
    expect(titles).toContain('A record for the accountant to see');
  });

  it('keeps it in the list when the page asks for the first page only', async () => {
    const after = await list(tokens.cfo!, '?page=1&page_size=20');
    expect(after.status).toBe(200);
    expect((after.body as { total: number }).total).toBeGreaterThan(0);
  });
});
