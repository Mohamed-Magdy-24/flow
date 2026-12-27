import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/** audit_log entries carry the factory they belong to; admin.audit readers see only the factories they may see. */
let h: Harness;
const tok: Record<string, string> = {};
const MARK_A = 'AUDIT-SCOPE-F1-5521';
const MARK_B = 'AUDIT-SCOPE-F2-5521';

beforeAll(async () => {
  h = await startHarness();
  for (const k of ['employee', 'employee2', 'cfo', 'gm', 'factorymanager']) tok[k] = await h.login(k);
  for (const [k, site, mark] of [['employee', h.sites.F1, MARK_A], ['employee2', h.sites.F2, MARK_B]] as const) {
    const r = await h.call('POST', '/documents', {
      token: tok[k]!,
      body: { typeCode: 'PCV', siteId: site, summary: mark, amount: '10', currency: 'EGP', payload: { payee: 'V', purpose: 'P' } },
    });
    expect(r.status).toBe(201);
  }
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('audit log factory scope', () => {
  it('stores the factory on document entries', async () => {
    const rows = (await h.pool.query(`SELECT a.site_id, d.summary FROM audit_log a JOIN documents d ON d.id = a.entity_id WHERE a.entity = 'document'`)).rows;
    const a = rows.find((r) => r.summary === MARK_A);
    const b = rows.find((r) => r.summary === MARK_B);
    expect(a.site_id).toBe(h.sites.F1);
    expect(b.site_id).toBe(h.sites.F2);
  });

  it('a reader who sees every factory gets entries of both', async () => {
    const r = await h.call('GET', '/audit-log', { token: tok.cfo! });
    expect(r.status).toBe(200);
    expect((r.body as { total: number }).total).toBeGreaterThan(0);
    const total = (await h.pool.query('SELECT count(*)::int AS n FROM audit_log')).rows[0].n;
    expect((r.body as { total: number }).total).toBe(total);
  });

  it('a reader bound to one factory sees only that factory', async () => {
    // give an F1-only user the audit capability, then read
    const grant = await h.call('PUT', `/access/users/${h.ids.factorymanager}/capabilities`, {
      token: tok.cfo!,
      body: { overrides: [{ key: 'admin.audit', effect: 'allow' }] },
    });
    expect(grant.status).toBe(202);
    expect((await h.call('POST', `/privilege-changes/${grant.body.privilegeChangeRequestId}/approve`, { token: tok.gm!, body: {} })).status).toBe(200);
    const r = await h.call('GET', '/audit-log', { token: tok.factorymanager! });
    expect(r.status).toBe(200);
    const items = (r.body as { items: { entity: string; entityId: string }[] }).items;
    expect(items.length).toBeGreaterThan(0);
    const scoped = (await h.pool.query('SELECT count(*)::int AS n FROM audit_log WHERE site_id = $1', [h.sites.F1])).rows[0].n;
    const all = (await h.pool.query('SELECT count(*)::int AS n FROM audit_log')).rows[0].n;
    expect((r.body as { total: number }).total).toBe(scoped);
    expect(scoped).toBeLessThan(all);
    expect(JSON.stringify(r.body)).not.toContain(MARK_B);
    const byDoc = await h.call('GET', `/audit-log?document=${MARK_B}`, { token: tok.factorymanager! });
    expect((byDoc.body as { items: unknown[] }).items.length).toBe(0);
  });
});
