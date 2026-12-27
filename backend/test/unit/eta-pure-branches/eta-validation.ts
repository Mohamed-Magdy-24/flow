import { describe, expect, it } from 'vitest';
import { checkInvoice } from '../../../src/domain/eta/checks.js';
import { type EtaInvoice } from '../../../src/domain/eta/invoice.js';
import { codesOf, validInvoice, NOW } from './exact-decimal-money.js';

describe("ETA's validation rules against a tampered document", () => {
  it('passes the document Flow built', () => {
    expect(codesOf(validInvoice())).toEqual([]);
  });

  it.each([
    [(i: EtaInvoice) => (i.issuer.name = '  '), 'issuer.name.empty'],
    [(i: EtaInvoice) => (i.taxpayerActivityCode = '259'), 'issuer.activityCode.invalid'],
    [(i: EtaInvoice) => (i.issuer.address.country = 'SA'), 'issuer.address.country'],
    [(i: EtaInvoice) => (i.issuer.address.branchID = ''), 'issuer.address.branchId'],
    [(i: EtaInvoice) => (i.receiver.id = '123'), 'receiver.id.invalid'],
    [(i: EtaInvoice) => ((i.receiver.type = 'P'), (i.receiver.id = '123456789')), 'receiver.id.nationalId'],
    [(i: EtaInvoice) => (i.documentType = 'C' as never), 'documentType.invalid'],
    [(i: EtaInvoice) => (i.documentTypeVersion = '0.9' as never), 'documentTypeVersion.invalid'],
    [(i: EtaInvoice) => (i.dateTimeIssued = '2026-12-10 09:30:00'), 'dateTimeIssued.format'],
    [(i: EtaInvoice) => (i.internalID = ' '), 'internalID.empty'],
    [(i: EtaInvoice) => (i.totalSalesAmount += 5), 'invoice.totalSalesAmount.mismatch'],
    [(i: EtaInvoice) => (i.totalDiscountAmount += 5), 'invoice.totalDiscountAmount.mismatch'],
    [(i: EtaInvoice) => (i.netAmount += 5), 'invoice.netAmount.mismatch'],
    [(i: EtaInvoice) => (i.taxTotals = []), 'invoice.taxTotals.missing'],
    [(i: EtaInvoice) => i.taxTotals.push({ taxType: 'T2', amount: 1 }), 'invoice.taxTotals.unknown'],
    [(i: EtaInvoice) => (i.taxTotals[0]!.amount += 5), 'invoice.taxTotals.mismatch'],
  ])('catches the tampering as %s', (tamper, code) => {
    const invoice = structuredClone(validInvoice());
    tamper(invoice);
    expect(codesOf(invoice)).toContain(code);
  });

  it('a person receiver with a fourteen-digit national id passes that check', () => {
    const invoice = structuredClone(validInvoice());
    invoice.receiver.type = 'P';
    invoice.receiver.id = '29001011234567';
    expect(codesOf(invoice)).not.toContain('receiver.id.nationalId');
    expect(codesOf(invoice)).toEqual([]);
  });

  it('an invoice with no lines is refused by name', () => {
    const invoice = structuredClone(validInvoice());
    invoice.invoiceLines = [];
    invoice.totalSalesAmount = 0;
    invoice.netAmount = 0;
    invoice.totalAmount = 0;
    invoice.taxTotals = [];
    expect(codesOf(invoice)).toContain('invoiceLines.empty');
  });

  it.each([
    [(i: EtaInvoice) => (i.invoiceLines[0]!.description = ' '), 'line.description.empty'],
    [(i: EtaInvoice) => (i.invoiceLines[0]!.itemType = 'XXX' as never), 'line.itemType.invalid'],
    [(i: EtaInvoice) => (i.invoiceLines[0]!.itemCode = ''), 'line.itemCode.empty'],
    [(i: EtaInvoice) => (i.invoiceLines[0]!.unitType = ''), 'line.unitType.empty'],
    [(i: EtaInvoice) => (i.invoiceLines[0]!.quantity = 0), 'line.quantity.invalid'],
    [(i: EtaInvoice) => (i.invoiceLines[0]!.quantity = 1.123456), 'line.decimals.exceeded'],
    [(i: EtaInvoice) => (i.invoiceLines[0]!.unitValue.currencySold = 'USD'), 'line.currency.unsupported'],
    [(i: EtaInvoice) => (i.invoiceLines[0]!.salesTotal += 5), 'line.salesTotal.mismatch'],
    [(i: EtaInvoice) => (i.invoiceLines[0]!.netTotal += 5), 'line.netTotal.mismatch'],
    [(i: EtaInvoice) => (i.invoiceLines[0]!.total += 5), 'line.total.mismatch'],
    [(i: EtaInvoice) => (i.invoiceLines[0]!.taxableItems[0]!.amount += 5), 'line.taxAmount.mismatch'],
    [(i: EtaInvoice) => (i.invoiceLines[0]!.taxableItems[0]!.rate = 1000), 'line.rate.range'],
    [(i: EtaInvoice) => (i.invoiceLines[0]!.taxableItems[0]!.rate = 14.123), 'line.rate.decimals'],
    [(i: EtaInvoice) => (i.invoiceLines[0]!.taxableItems[0]!.amount = -1), 'line.taxAmount.negative'],
    [
      (i: EtaInvoice) => i.invoiceLines[0]!.taxableItems.push({ ...i.invoiceLines[0]!.taxableItems[0]! }),
      'line.taxType.duplicate',
    ],
    [
      (i: EtaInvoice) =>
        i.invoiceLines[0]!.taxableItems.push({ taxType: 'T13', subType: 'x', rate: 0, amount: 0 } as never),
      'line.taxType.unsupported',
    ],
    [
      (i: EtaInvoice) =>
        i.invoiceLines[0]!.taxableItems.push({ taxType: 'T3', subType: 'x', rate: 5, amount: 10 } as never),
      'line.rate.fixed',
    ],
  ])('catches the line tampering as %s', (tamper, code) => {
    const invoice = structuredClone(validInvoice());
    tamper(invoice);
    expect(codesOf(invoice)).toContain(code);
  });

  it('checks the line currency against the installation currency it is given', () => {
    const invoice = validInvoice();
    expect(checkInvoice(invoice, { now: NOW, currency: 'EGP' })).toEqual([]);
    expect(checkInvoice(invoice, { now: NOW, currency: 'USD' }).map((v) => v.code)).toContain('line.currency.unsupported');
  });

  it('every violation names the field it is about', () => {
    const invoice = structuredClone(validInvoice());
    invoice.issuer.id = '123';
    invoice.invoiceLines[0]!.description = '';
    const violations = checkInvoice(invoice, { now: NOW });
    expect(violations.find((v) => v.code === 'issuer.id.invalid')?.field).toBe('issuer.id');
    expect(violations.find((v) => v.code === 'line.description.empty')?.field).toBe('invoiceLines[0].description');
    expect(violations.every((v) => v.message.length > 0)).toBe(true);
  });
});
