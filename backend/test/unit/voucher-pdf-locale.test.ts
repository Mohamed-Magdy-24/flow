import { describe, expect, it } from 'vitest';
import { renderVoucherHtml, type VoucherData } from '../../src/infrastructure/pdf/voucher-pdf.js';

/**
 * The sheet a supplier keeps writes numbers the way the screen that raised it writes them.
 *
 * The audit's red: an Arabic web screen printed 14/12/2026 while the Arabic PDF of the same paper
 * printed ١٤/١٢/٢٠٢٦, so one document carried two numeral systems and the PDF was the copy that left
 * the building. The renderer now takes its text from the product's one rule (`domain/locale.ts`).
 */
const ARABIC_INDIC = /[\u0660-\u0669\u06F0-\u06F9]/;

const voucher = (overrides: Partial<VoucherData> = {}): VoucherData => ({
  number: 'CDV-BNF-2026-00001',
  id: '11111111-1111-1111-1111-111111111111',
  typeCode: 'CDV',
  typeName: 'قسيمة صرف',
  siteCode: 'BNF',
  status: 'APPROVED',
  statusName: 'معتمد',
  summary: 'قطع غيار',
  amount: '1500.50',
  currency: 'EGP',
  creatorName: 'Hana Employee',
  revision: 1,
  payload: { payee: 'Delta Supplies', dueOn: '2026-12-31' },
  fields: [
    { key: 'payee', labelEn: 'Payee', labelAr: 'المستفيد', type: 'text' },
    { key: 'dueOn', labelEn: 'Due on', labelAr: 'مستحق في', type: 'date' },
  ],
  payment: null,
  steps: [{ step_no: 1, revision: 1, decision: 'approved', assignee_name: 'Dina Department Manager', decided_at: '2026-12-13T10:00:00.000Z', signed: false }],
  workflowSteps: [{ stepNo: 1, roleCode: 'dept_manager' }],
  roleNames: { dept_manager: { en: 'Department Manager', ar: 'مدير القسم' } },
  signatures: [],
  ...overrides,
});

describe('the Arabic voucher prints the product’s digits', () => {
  it('writes the decision date and the amount in Latin digits, like the screen', () => {
    const html = renderVoucherHtml(voucher(), 'ar', 'https://flow.example/documents/1');
    expect(html).not.toMatch(ARABIC_INDIC);
    expect(html).toContain('13/12/2026');
    expect(html).toContain('1,500.50 EGP');
  });

  it('writes a date-typed field as a day, not as the stored ISO string', () => {
    const html = renderVoucherHtml(voucher(), 'ar', 'https://flow.example/documents/1');
    expect(html).toContain('31/12/2026');
    expect(html).not.toContain('2026-12-31');
  });

  it('prints the figure first and the code after it, in its own isolated run', () => {
    // Every screen writes 1,500.50 EGP. The sheet wrote the same string, but a bare amount inside an
    // Arabic cell is a neutral run the bidi algorithm reorders, so the page read EGP 1,500.50.
    for (const lang of ['ar', 'en'] as const) {
      const html = renderVoucherHtml(voucher(), lang, 'https://flow.example/documents/1');
      expect(html).toContain('<td><span dir="ltr" style="unicode-bidi:isolate;white-space:nowrap">1,500.50 EGP</span></td>');
      expect(html).not.toContain('EGP 1,500.50');
    }
  });

  it('writes the same day in English day-first, with the same grouped amount', () => {
    const html = renderVoucherHtml(voucher(), 'en', 'https://flow.example/documents/1');
    expect(html).toContain('13 Dec 2026');
    expect(html).toContain('31 Dec 2026');
    expect(html).toContain('1,500.50 EGP');
  });
});
