import { describe, expect, it } from 'vitest';
import { buildEtaInvoice, type InvoiceInput } from '../../src/domain/eta/invoice.js';
import { checkInvoice } from '../../src/domain/eta/checks.js';
import { formatDecimal } from '../../src/domain/eta/decimal.js';

const issuer = {
  rin: '113317713',
  name: 'Flow Factory',
  activityCode: '2599',
  branchId: '0',
  address: { country: 'EG', governate: 'Cairo', regionCity: 'Nasr City', street: '12 Factory Road', buildingNumber: '12' },
};

const receiver = {
  type: 'B' as const,
  id: '313717919',
  name: 'Buyer Company',
  address: { country: 'EG', governate: 'Giza', regionCity: 'Dokki', street: '4 Nile Street', buildingNumber: '4' },
};

const paper = (overrides: Partial<InvoiceInput> = {}): InvoiceInput => ({
  issuer,
  receiver,
  issuedAt: new Date('2026-12-10T09:30:00Z'),
  internalId: 'PR-BNF-2026-00042',
  lines: [
    { description: 'Steel sheet', itemType: 'EGS', itemCode: 'EG-113317713-0001', unitType: 'TNE', quantity: '2.5', unitPrice: '1000', taxCode: 'T1', taxSubtype: 'V009', taxRate: '14' },
    { description: 'Cutting service', itemType: 'EGS', itemCode: 'EG-113317713-0002', unitType: 'EA', quantity: '1', unitPrice: '500.5', taxCode: 'T1', taxSubtype: 'V009', taxRate: '14' },
  ],
  ...overrides,
});

describe('the ETA invoice built from a paper', () => {
  it('takes every identity field from the paper and the company configuration', () => {
    const { invoice } = buildEtaInvoice(paper());
    expect(invoice.documentType).toBe('I');
    expect(invoice.documentTypeVersion).toBe('1.0');
    expect(invoice.internalID).toBe('PR-BNF-2026-00042');
    expect(invoice.issuer.id).toBe('113317713');
    expect(invoice.issuer.name).toBe('Flow Factory');
    expect(invoice.issuer.address.branchID).toBe('0');
    expect(invoice.taxpayerActivityCode).toBe('2599');
    expect(invoice.receiver.id).toBe('313717919');
    expect(invoice.dateTimeIssued).toBe('2026-12-10T09:30:00Z');
  });

  it('uses the tax rate the company configured, and nothing else', () => {
    const at14 = buildEtaInvoice(paper());
    const at5 = buildEtaInvoice(
      paper({
        lines: [{ description: 'Steel sheet', itemType: 'EGS', itemCode: 'EG-1', unitType: 'TNE', quantity: '2.5', unitPrice: '1000', taxCode: 'T1', taxSubtype: 'V009', taxRate: '5' }],
      }),
    );
    expect(at14.invoice.invoiceLines[0]?.taxableItems[0]?.amount).toBe(350);
    expect(at5.invoice.invoiceLines[0]?.taxableItems[0]?.amount).toBe(125);
    expect(formatDecimal(at14.total)).toBe('3420.57');
    expect(formatDecimal(at5.total)).toBe('2625.00');
  });

  it('adds up the lines exactly, to five decimal places', () => {
    const { invoice, total, taxTotals } = buildEtaInvoice(paper());
    // 2.5 x 1000 = 2500, VAT 14% = 350; 1 x 500.5 = 500.5, VAT 14% = 70.07
    expect(invoice.invoiceLines[0]?.salesTotal).toBe(2500);
    expect(invoice.invoiceLines[0]?.total).toBe(2850);
    expect(invoice.invoiceLines[1]?.salesTotal).toBe(500.5);
    expect(invoice.invoiceLines[1]?.total).toBe(570.57);
    expect(invoice.totalSalesAmount).toBe(3000.5);
    expect(invoice.netAmount).toBe(3000.5);
    expect(formatDecimal(total)).toBe('3420.57');
    expect(invoice.totalAmount).toBe(3420.57);
    expect(taxTotals.get('T1')).toBe(42_007_000n);
    expect(invoice.taxTotals).toEqual([{ taxType: 'T1', amount: 420.07 }]);
  });

  it('takes a discount off the line before the tax is worked out', () => {
    const { invoice } = buildEtaInvoice(
      paper({
        lines: [
          { description: 'Steel sheet', itemType: 'EGS', itemCode: 'EG-1', unitType: 'TNE', quantity: '1', unitPrice: '1000', discountRate: '10', taxCode: 'T1', taxSubtype: 'V009', taxRate: '14' },
        ],
      }),
    );
    expect(invoice.invoiceLines[0]?.discount.amount).toBe(100);
    expect(invoice.invoiceLines[0]?.netTotal).toBe(900);
    expect(invoice.invoiceLines[0]?.taxableItems[0]?.amount).toBe(126);
    expect(invoice.invoiceLines[0]?.total).toBe(1026);
    expect(invoice.totalDiscountAmount).toBe(100);
  });

  it('deducts the withholding tax from the line total, the way ETA documents it', () => {
    const { invoice } = buildEtaInvoice(
      paper({
        lines: [
          { description: 'Contracting work', itemType: 'EGS', itemCode: 'EG-1', unitType: 'EA', quantity: '1', unitPrice: '1000', taxCode: 'T1', taxSubtype: 'V009', taxRate: '14' },
          { description: 'Withholding', itemType: 'EGS', itemCode: 'EG-2', unitType: 'EA', quantity: '1', unitPrice: '1000', taxCode: 'T4', taxSubtype: 'W001', taxRate: '1' },
        ],
      }),
    );
    const withheld = invoice.invoiceLines[1];
    expect(withheld?.taxableItems[0]?.amount).toBe(10);
    expect(withheld?.total).toBe(990);
    expect(invoice.taxTotals).toContainEqual({ taxType: 'T4', amount: 10 });
  });

  it('refuses a tax type this build does not implement instead of guessing at it', () => {
    expect(() =>
      buildEtaInvoice(
        paper({
          lines: [{ description: 'Fee', itemType: 'EGS', itemCode: 'EG-1', unitType: 'EA', quantity: '1', unitPrice: '10', taxCode: 'T15', taxRate: '0' }],
        }),
      ),
    ).toThrow(/T13/);
  });

  it('refuses a quantity of zero and a discount larger than the line', () => {
    expect(() =>
      buildEtaInvoice(paper({ lines: [{ description: 'x', itemType: 'EGS', itemCode: 'EG-1', unitType: 'EA', quantity: '0', unitPrice: '10', taxCode: 'T1', taxRate: '14' }] })),
    ).toThrow(/greater than zero/);
    expect(() =>
      buildEtaInvoice(
        paper({ lines: [{ description: 'x', itemType: 'EGS', itemCode: 'EG-1', unitType: 'EA', quantity: '1', unitPrice: '10', discountAmount: '11', taxCode: 'T1', taxRate: '14' }] }),
      ),
    ).toThrow(/larger than the line/);
  });
});

describe("ETA's own rules applied before signing", () => {
  it('passes a document Flow built', () => {
    const { invoice } = buildEtaInvoice(paper());
    expect(checkInvoice(invoice, { now: new Date('2026-12-10T10:00:00Z') })).toEqual([]);
  });

  it('catches a total that does not follow from the lines', () => {
    const { invoice } = buildEtaInvoice(paper());
    const tampered = { ...invoice, totalAmount: invoice.totalAmount + 1 };
    const violations = checkInvoice(tampered, { now: new Date('2026-12-10T10:00:00Z') });
    expect(violations.map((v) => v.code)).toContain('invoice.totalAmount.mismatch');
  });

  it('catches an issue time in the future and a receiver that is the issuer', () => {
    const { invoice } = buildEtaInvoice(paper());
    const future = checkInvoice(invoice, { now: new Date('2026-12-09T10:00:00Z') });
    expect(future.map((v) => v.code)).toContain('dateTimeIssued.future');
    const same = checkInvoice({ ...invoice, receiver: { ...invoice.receiver, id: invoice.issuer.id } }, { now: new Date('2026-12-10T10:00:00Z') });
    expect(same.map((v) => v.code)).toContain('receiver.sameAsIssuer');
  });

  it('catches a registration number that is not nine digits', () => {
    const { invoice } = buildEtaInvoice(paper());
    const violations = checkInvoice({ ...invoice, issuer: { ...invoice.issuer, id: '12345' } }, { now: new Date('2026-12-10T10:00:00Z') });
    expect(violations.map((v) => v.code)).toContain('issuer.id.invalid');
  });
});
