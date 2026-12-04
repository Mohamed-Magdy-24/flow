import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};
beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'accountsadmin', 'accountant', 'factorymanager2']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => {
  await h?.stop();
});

describe('auto-archive of completed documents', () => {
  it('files an approved document once, copies attachments, links it back, and keeps files to archive readers', async () => {
    const c = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Finished paper', amount: '5.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'transfer', purpose: 'Auto' } },
    });
    const id = c.body.id as string;
    const fd = new FormData();
    fd.append('file', new Blob(['voucher scan text ZEBRAWORD'], { type: 'text/plain' }), 'scan.txt');
    expect((await h.app.inject({ method: 'POST', url: `/api/v1/documents/${id}/attachments`, headers: { authorization: `Bearer ${tokens.employee!}` }, payload: fd })).statusCode).toBe(201);
    await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: c.body.version } });

    // still in review: nothing is filed
    await h.services.archive.autoFileCompleted(50);
    expect((await h.pool.query('SELECT 1 FROM archive_items WHERE source_document_id = $1', [id])).rowCount).toBe(0);

    // approved (test data): filed once, however often the sweep runs
    await h.pool.query(`UPDATE documents SET status = 'APPROVED' WHERE id = $1`, [id]);
    // closed 31 days ago: past the default 30-day rule
    await h.pool.query(`UPDATE documents SET closed_at = now() - interval '31 days' WHERE id = $1`, [id]);
    expect(await h.services.archive.autoFileCompleted(50)).toBeGreaterThanOrEqual(1);
    expect(await h.services.archive.autoFileCompleted(50)).toBe(0);
    const rows = await h.pool.query('SELECT id FROM archive_items WHERE source_document_id = $1', [id]);
    expect(rows.rowCount).toBe(1);
    const itemId = rows.rows[0].id as string;

    const detail = await h.call('GET', `/archive/items/${itemId}`, { token: tokens.accountant! });
    expect(detail.status).toBe(200);
    expect(detail.body.files).toHaveLength(1);
    expect(detail.body.links).toHaveLength(1);
    const fileId = detail.body.files[0].id as string;
    expect((await h.call('GET', `/archive/files/${fileId}/download`, { token: tokens.accountant! })).status).toBe(200);
    // content search finds the copied attachment
    const hit = await h.call('GET', '/archive/items?q=zebraword', { token: tokens.accountant! });
    expect((hit.body.items as { id: string }[]).map((i) => i.id)).toContain(itemId);

    // people without archive access, or without that factory, cannot read the record or file
    expect((await h.call('GET', `/archive/items/${itemId}`, { token: tokens.employee! })).status).toBe(403);
    expect((await h.call('GET', `/archive/files/${fileId}/download`, { token: tokens.employee! })).status).toBe(403);
    expect([403, 404]).toContain((await h.call('GET', `/archive/files/${fileId}/download`, { token: tokens.factorymanager2! })).status);
    // the attachment stays on the live document, unchanged
    expect((await h.pool.query('SELECT 1 FROM attachments WHERE document_id = $1', [id])).rowCount).toBe(1);
    const audit = await h.pool.query(`SELECT action FROM audit_log WHERE entity_id = $1`, [itemId]);
    expect(audit.rows.map((r) => r.action)).toContain('auto_archive');
  });
});
