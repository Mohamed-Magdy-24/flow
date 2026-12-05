import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2', 'cfo']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => h?.stop());

async function createDraft(token: string, site: string, summary: string): Promise<string> {
  const r = await h.call('POST', '/documents', {
    token,
    body: { typeCode: 'CDV', siteId: site, summary, amount: '10.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'x' } },
  });
  expect(r.status).toBe(201);
  return (r.body as { id: string }).id;
}

describe('query and header abuse', () => {
  it.each(['page=-5', 'page=0', 'page=abc', 'page=99999999999999999999', 'page_size=0', 'page_size=-1', 'page_size=1000000', 'page_size=abc', 'page[]=1&page[]=2', 'status[]=a&status[]=b', 'q=%00', `q=${'%25'.repeat(90)}`])(
    'answers %s with a clean 200 or 4xx, never a 500',
    async (qs) => {
      const r = await h.call('GET', `/documents?scope=visible&${qs}`, { token: tokens.cfo! });
      expect(r.status).toBeLessThan(500);
      if (r.status === 200) {
        expect(r.body.items.length).toBeLessThanOrEqual(100);
        expect(r.body.page).toBeGreaterThanOrEqual(1);
      }
    },
  );

  it('never returns more rows than the page maximum', async () => {
    const r = await h.call('GET', '/documents?scope=visible&page_size=1000000', { token: tokens.cfo! });
    expect(r.body.pageSize).toBeLessThanOrEqual(100);
  });

  it('refuses a foreign active-factory header for a one-factory user', async () => {
    const r = await h.call('GET', '/documents', { token: tokens.employee!, site: h.sites.F2 });
    expect([403, 404]).toContain(r.status);
    const bad = await h.call('GET', '/documents', { token: tokens.employee!, site: 'not-a-uuid' });
    expect(bad.status).toBeLessThan(500);
  });
});

describe('cross-factory isolation', () => {
  it('a factory 2 document never shows up for a factory 1 employee in lists, search or detail', async () => {
    const id = await createDraft(tokens.employee2!, h.sites.F2, 'secret-f2-marker-7731');
    const list = await h.call('GET', '/documents?scope=visible&q=secret-f2-marker-7731', { token: tokens.employee! });
    expect(list.status).toBe(200);
    expect(list.body.items).toEqual([]);
    const detail = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect([403, 404]).toContain(detail.status);
    const pdf = await h.call('GET', `/documents/${id}/pdf`, { token: tokens.employee! });
    expect([403, 404]).toContain(pdf.status);
  });
});

describe('body abuse', () => {
  it('ignores prototype-pollution keys and does not change behaviour afterwards', async () => {
    const r = await h.app.inject({
      method: 'POST',
      url: '/api/v1/documents',
      headers: { authorization: `Bearer ${tokens.employee!}`, 'content-type': 'application/json' },
      payload: '{"typeCode":"CDV","siteId":"' + h.sites.F1 + '","summary":"p","amount":"1.00","currency":"EGP","payload":{"__proto__":{"admin":true},"payee":"A","paymentMethod":"cash","purpose":"x"},"__proto__":{"polluted":true}}',
    });
    expect(r.statusCode).toBeLessThan(500);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });

  it('rejects a duplicate concurrent approval so a step is decided once', async () => {
    const id = await createDraft(tokens.employee!, h.sites.F1, 'race test');
    const d = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    const [a, b] = await Promise.all([
      h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: d.body.version } }),
      h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: d.body.version } }),
    ]);
    expect([a.status, b.status].filter((s) => s === 204)).toHaveLength(1);
    expect([a.status, b.status].some((s) => s === 409)).toBe(true);
  });
});

describe('NUL characters', () => {
  it('are refused with a validation error in the query and in a JSON body', async () => {
    const q = await h.call('GET', '/documents?scope=visible&q=%00', { token: tokens.cfo! });
    expect(q.status).toBe(422);
    const body = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'a\u0000b', amount: '1.00', currency: 'EGP', payload: {} },
    });
    expect(body.status).toBe(422);
  });
});
