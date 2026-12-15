import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { renderVoucherHtml } from '../../src/infrastructure/pdf/voucher-pdf.js';
import { startHarness, type Harness } from './harness.js';

/**
 * The paper that leaves the building prints the same words the screen does: the field labels the type
 * was built with and the status in the sheet's language, never the stored keys or the bare enum.
 */
let h: Harness;
let employee = '';

beforeAll(async () => {
  h = await startHarness();
  employee = await h.login('employee');
}, 120_000);

afterAll(async () => {
  await h?.stop();
});

describe('the voucher the PDF is drawn from', () => {
  it('carries labels and a localized status for a paper in review, in both languages', async () => {
    const made = await h.call('POST', '/documents', {
      token: employee,
      body: {
        typeCode: 'CDV',
        siteId: h.sites.F1,
        summary: 'Spare parts',
        amount: '1500.00',
        currency: 'EGP',
        payload: { payee: 'Delta Supplies', paymentMethod: 'cash', purpose: 'Pump repair' },
      },
    });
    expect(made.status, JSON.stringify(made.body)).toBe(201);
    const id = made.body.id as string;
    expect((await h.call('POST', `/documents/${id}/submit`, { token: employee, body: { version: made.body.version } })).status).toBe(204);

    const principal = await h.services.users.loadPrincipal(h.pool, h.ids['employee']!);
    const data = await h.services.documentReads.voucher(principal!, id);
    const statusEntry = data.detail.currentStatus as { nameEn: string; nameAr: string } | null;
    expect(statusEntry, 'the detail carries the status entry the sheet prints').toBeTruthy();
    // The catalogue names the PDF route reads for the sheet, keyed by code (migration 091).
    const roleRows = await h.pool.query<{ code: string; name_en: string; name_ar: string }>('SELECT code, name_en, name_ar FROM roles');
    const roleNames = Object.fromEntries(roleRows.rows.map((r) => [r.code, { en: r.name_en, ar: r.name_ar }]));

    const html = (lang: 'en' | 'ar') =>
      renderVoucherHtml(
        {
          number: data.detail.number,
          id: data.detail.id,
          typeCode: data.detail.typeCode,
          typeName: lang === 'ar' ? data.typeNameAr : data.typeNameEn,
          siteCode: data.detail.siteCode,
          status: data.detail.status,
          statusName: lang === 'ar' ? statusEntry!.nameAr : statusEntry!.nameEn,
          summary: data.detail.summary,
          amount: data.detail.amount ?? null,
          currency: data.detail.currency,
          creatorName: data.detail.creatorName,
          revision: data.detail.revision,
          payload: data.detail.payload,
          fields: data.fields,
          payment: null,
          steps: [],
          workflowSteps: data.detail.workflowSteps,
          roleNames,
          signatures: [],
        },
        lang,
        'https://flow.example/documents/1',
      );

    const ar = html('ar');
    expect(statusEntry!.nameAr).toBeTruthy();
    expect(ar).toContain(statusEntry!.nameAr!);
    expect(ar).not.toContain('IN_REVIEW');
    expect(ar).toContain('المورد');
    expect(ar).toContain('الوصف');
    expect(ar).not.toContain('<th>payee</th>');
    expect(ar).not.toContain('<th>purpose</th>');

    const en = html('en');
    expect(en).toContain('Payee');
    expect(en).toContain('Purpose');
    expect(en).not.toContain('<th>payee</th>');
  }, 120_000);
});
