import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * A person who cannot see a paper is told it does not exist, not that they may not work on
 * e-invoices - a 403 would confirm there is something there. Only a person who can see it, and is
 * refused by a rule, gets a 403 that names the rule. And the invoice does not move either way.
 */
let h: Harness;
let cfo = '';
let gm = '';
let employee = '';
let outsider = '';
let docId = '';

beforeAll(async () => {
  h = await startHarness();
  cfo = await h.login('cfo');
  gm = await h.login('gm');
  employee = await h.login('employee');
  outsider = await h.login('employee2');
  const made = await h.call('POST', '/documents', {
    token: employee,
    body: { typeCode: 'PR', siteId: h.sites.F1, summary: 'ETA visibility', amount: '100.00', currency: 'EGP', payload: { description: 'Stationery', requiredBy: '2026-12-31' } },
  });
  docId = made.body.id;
}, 120_000);

afterAll(async () => {
  await h?.stop();
});

describe('an e-invoice the person cannot see', () => {
  it('says the paper does not exist rather than that they may not work on invoices', async () => {
    const r = await h.call('GET', `/documents/${docId}/eta/attempts`, { token: outsider });
    expect(r.status).toBe(404);
  });

  it('refuses with the rule named when they can see it and a rule says no, and submits nothing', async () => {
    const before = await h.pool.query('SELECT count(*)::int AS n FROM eta_submissions WHERE document_id = $1', [docId]);
    const rule = await h.call('POST', '/rules', {
      token: cfo,
      body: { subject: { kind: 'everyone' }, action: 'documents.etaInvoice', resource: { kind: 'global' }, effect: 'deny', note: 'E-invoicing closed for this proof' },
    });
    expect(rule.status).toBe(201);

    const r = await h.call('GET', `/documents/${docId}/eta/attempts`, { token: employee });
    expect(r.status).toBe(403);
    expect(JSON.stringify(r.body)).toContain(rule.body.code);

    const after = await h.pool.query('SELECT count(*)::int AS n FROM eta_submissions WHERE document_id = $1', [docId]);
    expect(after.rows[0].n).toBe(before.rows[0].n);

    { const del = await h.call('DELETE', `/rules/${rule.body.id}`, { token: cfo }); if (del.status === 202) await h.call('POST', `/privilege-changes/${del.body.privilegeChangeRequestId}/approve`, { token: gm, body: {} }); }
  });
});
