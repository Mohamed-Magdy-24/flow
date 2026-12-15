import { describe, expect, it } from 'vitest';
import { renderVoucherHtml, type VoucherData } from '../../src/infrastructure/pdf/voucher-pdf.js';

/** The printed sheet and the PDF carry the same date the screen does, isolated inside the sheet. */
const voucher = (): VoucherData => ({
  number: 'CDV-BNF-2026-00001',
  id: '11111111-1111-1111-1111-111111111111',
  typeCode: 'CDV',
  typeName: 'Cash disbursement voucher',
  siteCode: 'BNF',
  status: 'APPROVED',
  statusName: 'Approved',
  summary: 'Spare parts',
  amount: '1500.50',
  currency: 'EGP',
  creatorName: 'Hana Employee',
  revision: 1,
  payload: { payee: 'Delta Supplies' },
  payment: { reference: 'TRX-9', note: null, paidByName: 'Fares Finance', paidAt: '2026-12-14T09:05:00.000Z' },
  steps: [
    { step_no: 1, revision: 1, decision: 'approved', assignee_name: 'Dina Department Manager', decided_at: '2026-12-13T10:00:00.000Z', signed: false },
  ],
  workflowSteps: [{ stepNo: 1, roleCode: 'dept_manager' }],
  roleNames: { dept_manager: { en: 'Department Manager', ar: 'مدير القسم' } },
  signatures: [],
});

describe('a date on the printed sheet', () => {
  it('reads day first in English and sits in its own isolated run', () => {
    const html = renderVoucherHtml(voucher(), 'en', 'https://flow.example/documents/1');
    expect(html).toContain('<span dir="ltr" style="unicode-bidi:isolate;white-space:nowrap">13 Dec 2026');
    expect(html).toContain('14 Dec 2026');
  });

  it('reads day first in Latin digits in Arabic, with no mark left to reverse it', () => {
    const html = renderVoucherHtml(voucher(), 'ar', 'https://flow.example/documents/1');
    const all = [...html.matchAll(/<span dir="ltr" style="unicode-bidi:isolate;white-space:nowrap">([^<]*)<\/span>/g)].map((m) => m[1]!);
    // The sheet isolates its amounts the same way now, so a run is a date by its shape, not by being a run.
    const runs = all.filter((run) => /^\d{1,2}\/\d{1,2}\/\d{4}/.test(run));
    expect(runs.length).toBeGreaterThanOrEqual(2);
    for (const run of runs) {
      // One numeral system for the product: Latin digits in Arabic too, no Arabic-Indic digit, no
      // right-to-left mark left to reverse the groups, and the day before the year.
      expect(run).not.toMatch(/[\u0660-\u0669\u06F0-\u06F9]/);
      expect(run).toMatch(/[0-9]/);
      expect(run).not.toMatch(/[\u200E\u200F]/);
      expect(['13', '14']).toContain(run.split('/')[0]);
      expect(run.split('/')[2]!.startsWith('2026')).toBe(true);
    }
  });
});
