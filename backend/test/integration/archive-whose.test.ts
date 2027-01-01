import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * His words: "finished papers (mine and my department's) appear; the accountant sees all departments'
 * per the rules". The archive had a mine-only switch and nothing for the department; this proves the
 * department choice shows a colleague's record and never another department's.
 */
let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'accountsmanager']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => { await h?.stop(); });

const create = (token: string, title: string) =>
  h.call('POST', '/archive/items', { token, body: { siteId: h.sites.F1, typeCode: 'CDV', title, docDate: '2026-12-20' } });
const list = (token: string, query: string) => h.call('GET', `/archive/items${query}`, { token });
const titles = (body: unknown) => (body as { items: { id: string; title: string }[] }).items;

describe('whose records the archive shows', () => {
  it('shows a colleague of the same department under "my department", and nobody of another one', async () => {
    // The department of each record is the department of the person who filed it, so the two records are
    // filed by two people in two departments, and the reader is put in the first one.
    const inside = await create(tokens.cfo!, 'Filed inside the department');
    const outside = await create(tokens.cfo!, 'Filed in another department');
    expect(inside.status).toBe(201);
    expect(outside.status).toBe(201);
    // Who filed each record is placed where the filter has to read it: two people in two departments.
    await h.pool.query(`UPDATE archive_items SET created_by = (SELECT id FROM users WHERE full_name = 'Hana Employee') WHERE id = $1`, [(inside.body as { id: string }).id]);
    await h.pool.query(`UPDATE archive_items SET created_by = (SELECT id FROM users WHERE full_name = 'Omar Employee') WHERE id = $1`, [(outside.body as { id: string }).id]);
    await h.pool.query(
      `UPDATE users SET department_id = (SELECT department_id FROM users WHERE full_name = 'Hana Employee')
        WHERE id = (SELECT u.id FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id WHERE r.code = 'accounts_manager' LIMIT 1)`,
    );

    const department = await list(tokens.accountsmanager!, '?whose=department');
    expect(department.status).toBe(200);
    const shown = titles(department.body).map((item) => item.title);
    expect(shown).toContain('Filed inside the department');
    expect(shown).not.toContain('Filed in another department');
  }, 60_000);

  it('keeps "mine" to the person himself', async () => {
    const mine = await list(tokens.accountsmanager!, '?whose=mine');
    expect(mine.status).toBe(200);
    const shown = titles(mine.body).map((item) => item.title);
    expect(shown).not.toContain('Filed inside the department');
    expect(shown).not.toContain('Filed in another department');
  }, 60_000);

  it('refuses a value that is neither, and keeps the finance lead seeing every department', async () => {
    expect((await list(tokens.accountsmanager!, '?whose=everyone')).status).toBe(422);
    const all = await list(tokens.cfo!, '');
    expect(all.status).toBe(200);
    const shown = titles(all.body).map((item) => item.title);
    expect(shown).toContain('Filed inside the department');
    expect(shown).toContain('Filed in another department');
  }, 60_000);
});
