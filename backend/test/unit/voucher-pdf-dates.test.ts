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
  signatures: [],
});

describe('a date on the printed sheet', () => {
  it('reads day first in English and sits in its own isolated run', () => {
    const html = renderVoucherHtml(voucher(), 'en', 'https://flow.example/documents/1');
    expect(html).toContain('<span dir="ltr" style="unicode-bidi:isolate;white-space:nowrap">13 Dec 2026');
    expect(html).toContain('14 Dec 2026');
  });

  it('reads day first with Arabic-Indic digits in Arabic, with no mark left to reverse it', () => {
    const html = renderVoucherHtml(voucher(), 'ar', 'https://flow.example/documents/1');
    const runs = [...html.matchAll(/<span dir="ltr" style="unicode-bidi:isolate;white-space:nowrap">([^<]*)<\/span>/g)].map((m) => m[1]!);
    expect(runs.length).toBeGreaterThanOrEqual(2);
    for (const run of runs) {
      // Arabic-Indic digits, no Latin digit, no right-to-left mark, and the day before the year.
      expect(run).toMatch(/[\u0660-\u0669]/);
      expect(run).not.toMatch(/[0-9]/);
      expect(run).not.toMatch(/[\u200E\u200F]/);
      // The day comes first and the year last: the reverse is what the sheet showed before.
      expect(run.split('/')[0]).toMatch(/^\u0661\u0663$|^\u0661\u0664$/);
      expect(run.split('/')[2]!.startsWith('\u0662\u0660\u0662\u0666')).toBe(true);
    }
  });
});
