import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2', 'deptmanager', 'cfo']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

interface ContactRow {
  id: string;
  full_name: string;
  email: string;
  roles: string[];
  site_ids: string[];
}

async function contacts(as: string): Promise<ContactRow[]> {
  const r = await h.call('GET', '/dm/contacts', { token: tokens[as]! });
  expect(r.status).toBe(200);
  return (r.body as { items: ContactRow[] }).items;
}

describe('dm contacts directory', () => {
  it('a standard user sees only managers and admins who share a site', async () => {
    const items = await contacts('employee');
    const names = items.map((c) => c.full_name);
    expect(names).toContain('Dina Department Manager');
    expect(names).toContain('Fadi Factory Manager');
    expect(names).toContain('Chadi CFO');
    expect(names).not.toContain('Omar Employee');
    expect(names).not.toContain('Mona Department Manager');
    for (const c of items) {
      expect(c.roles.some((r) => r !== 'standard_user')).toBe(true);
    }
  });

  it('a manager sees everyone sharing a site, including standard users', async () => {
    const items = await contacts('deptmanager');
    const names = items.map((c) => c.full_name);
    expect(names).toContain('Hana Employee');
    expect(names).not.toContain('Omar Employee');
    expect(names).not.toContain('Mona Department Manager');
  });

  it('a cross-site role sees every active user', async () => {
    const items = await contacts('cfo');
    const names = items.map((c) => c.full_name);
    expect(names).toContain('Omar Employee');
    expect(names).toContain('Mona Department Manager');
    expect(names).not.toContain('Chadi CFO');
  });
});
