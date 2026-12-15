import { add, parseDecimal, percentOf, subtract, sum } from './decimal.js';
import { ETA_TAX_TYPES, type EtaInvoice, type EtaInvoiceLine } from './invoice.js';
import { DEFAULT_INSTALLATION_CURRENCY } from '../currency.js';

/**
 * ETA's published rules for an invoice, applied to a document before it is signed
 * (sdk.invoicing.eta.gov.eg/document-validation-rules/ and /documents/invoice-v1-0/, retrieved
 * 2026-12-14). ETA applies these on its side too, together with validators this build cannot run
 * offline (taxpayer status, national id, code tables, signature validation), so passing here means
 * the document is well formed, not that ETA will accept it.
 */
export interface Violation {
  readonly code: string;
  readonly field: string;
  readonly message: string;
}

/** ETA allows a tolerance of 0.5 on its calculation rules; this build checks its own arithmetic to a hundredth. */
const TOLERANCE = parseDecimal('0.005');

function dec(value: number, field: string): bigint {
  if (!Number.isFinite(value)) throw new Error(`${field} is not a number`);
  return parseDecimal(value.toFixed(5), field);
}

function decimalPlaces(value: number): number {
  const text = String(value);
  const dot = text.indexOf('.');
  return dot === -1 ? 0 : text.length - dot - 1;
}

function absolute(value: bigint): bigint {
  return value < 0n ? -value : value;
}

function checkLine(line: EtaInvoiceLine, index: number, currency: string, out: Violation[]): void {
  const at = `invoiceLines[${index}]`;
  const fail = (code: string, field: string, message: string) => out.push({ code, field: `${at}.${field}`, message });

  if (line.description.trim().length === 0) fail('line.description.empty', 'description', 'A line needs a description');
  if (line.itemType !== 'EGS' && line.itemType !== 'GS1') fail('line.itemType.invalid', 'itemType', 'ETA accepts EGS or GS1 as the item coding scheme');
  if (line.itemCode.trim().length === 0) fail('line.itemCode.empty', 'itemCode', 'A line needs an item code');
  if (line.unitType.trim().length === 0) fail('line.unitType.empty', 'unitType', 'A line needs a unit type code from ETA\u2019s table');
  if (!(line.quantity > 0)) fail('line.quantity.invalid', 'quantity', 'Quantity must be greater than zero');
  const amounts: readonly (readonly [string, number])[] = [
    ['quantity', line.quantity],
    ['unitValue.amountEGP', line.unitValue.amountEGP],
    ['salesTotal', line.salesTotal],
    ['discount.amount', line.discount.amount],
    ['netTotal', line.netTotal],
    ['total', line.total],
  ];
  for (const [field, value] of amounts) {
    if (decimalPlaces(value) > 5) fail('line.decimals.exceeded', field, `${field} has more than five decimal places`);
  }
  if (line.unitValue.currencySold !== currency) fail('line.currency.unsupported', 'unitValue.currencySold', `This installation issues ${currency} invoices only`);

  const seen = new Set<string>();
  for (const [i, item] of line.taxableItems.entries()) {
    if (seen.has(item.taxType)) fail('line.taxType.duplicate', `taxableItems[${i}].taxType`, `Tax type ${item.taxType} appears twice on one line`);
    seen.add(item.taxType);
    const rule = ETA_TAX_TYPES[item.taxType];
    if (!rule) fail('line.taxType.unsupported', `taxableItems[${i}].taxType`, `Tax type ${item.taxType} is not one this build implements`);
    if (item.rate < 0 || item.rate > 999) fail('line.rate.range', `taxableItems[${i}].rate`, 'A tax rate must be between 0 and 999');
    if (item.rate > 0 && decimalPlaces(item.rate) > 2) fail('line.rate.decimals', `taxableItems[${i}].rate`, 'A tax rate has at most two decimal places');
    if (rule?.kind === 'fixed' && item.rate !== 0) fail('line.rate.fixed', `taxableItems[${i}].rate`, 'A fixed-amount tax carries a zero rate');
    if (item.amount < 0) fail('line.taxAmount.negative', `taxableItems[${i}].amount`, 'A tax amount cannot be negative');
  }

  const quantity = dec(line.quantity, 'quantity');
  const unitPrice = dec(line.unitValue.amountEGP, 'unitValue.amountEGP');
  const salesTotal = dec(line.salesTotal, 'salesTotal');
  const discount = dec(line.discount.amount, 'discount.amount');
  const netTotal = dec(line.netTotal, 'netTotal');

  const product = (quantity * unitPrice) / 100_000n;
  if (absolute(product - salesTotal) > TOLERANCE) fail('line.salesTotal.mismatch', 'salesTotal', 'Sales total is not quantity times unit price');
  if (absolute(subtract(salesTotal, discount) - netTotal) > TOLERANCE) fail('line.netTotal.mismatch', 'netTotal', 'Net total is not sales total less discount');

  let expectedTotal = netTotal;
  for (const item of line.taxableItems) {
    const amount = dec(item.amount, 'tax amount');
    const rule = ETA_TAX_TYPES[item.taxType];
    if (rule?.kind === 'percentage') {
      const computed = percentOf(netTotal, dec(item.rate, 'rate'));
      if (absolute(computed - amount) > TOLERANCE) {
        fail('line.taxAmount.mismatch', 'taxableItems.amount', `${item.taxType} is not ${item.rate}% of the net total`);
      }
    }
    expectedTotal = rule?.addsToLineTotal === false ? subtract(expectedTotal, amount) : add(expectedTotal, amount);
  }
  if (absolute(expectedTotal - dec(line.total, 'total')) > TOLERANCE) fail('line.total.mismatch', 'total', 'Line total does not follow from the net total and its tax items');
}

export function checkInvoice(invoice: EtaInvoice, options: { now: Date; currency?: string }): Violation[] {
  const out: Violation[] = [];
  const fail = (code: string, field: string, message: string) => out.push({ code, field, message });

  if (!/^[0-9]{9}$/.test(invoice.issuer.id)) fail('issuer.id.invalid', 'issuer.id', 'The issuer registration number is nine digits');
  if (invoice.issuer.name.trim().length === 0) fail('issuer.name.empty', 'issuer.name', 'The issuer needs its registered name');
  if (!/^[0-9]{4}$/.test(invoice.taxpayerActivityCode)) fail('issuer.activityCode.invalid', 'taxpayerActivityCode', 'The activity code is four digits');
  if (invoice.issuer.address.country !== 'EG') fail('issuer.address.country', 'issuer.address.country', 'An Egyptian business issuer must be in EG');
  if (!invoice.issuer.address.branchID) fail('issuer.address.branchId', 'issuer.address.branchID', 'ETA requires the registered branch id on an Egyptian business issuer');

  if (invoice.receiver.type === 'B' && !/^[0-9]{9}$/.test(invoice.receiver.id)) {
    fail('receiver.id.invalid', 'receiver.id', 'A business receiver\u2019s registration number is nine digits');
  }
  if (invoice.receiver.type === 'P' && !/^[0-9]{14}$/.test(invoice.receiver.id)) {
    fail('receiver.id.nationalId', 'receiver.id', 'A person receiver is identified by a fourteen-digit national id');
  }
  if (invoice.receiver.id === invoice.issuer.id) fail('receiver.sameAsIssuer', 'receiver.id', 'The receiver and the issuer cannot be the same taxpayer');

  if (invoice.documentType !== 'I') fail('documentType.invalid', 'documentType', 'This build issues invoices only (document type I)');
  if (invoice.documentTypeVersion !== '1.0') fail('documentTypeVersion.invalid', 'documentTypeVersion', 'This build issues document type version 1.0');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(invoice.dateTimeIssued)) {
    fail('dateTimeIssued.format', 'dateTimeIssued', 'The issue time must be UTC to the second');
  } else if (new Date(invoice.dateTimeIssued).getTime() > options.now.getTime() + 60_000) {
    fail('dateTimeIssued.future', 'dateTimeIssued', 'ETA refuses an issue time in the future');
  }
  if (invoice.internalID.trim().length === 0) fail('internalID.empty', 'internalID', 'The document needs the ERP reference ETA maps back');

  if (invoice.invoiceLines.length === 0) fail('invoiceLines.empty', 'invoiceLines', 'An invoice needs at least one line');
  invoice.invoiceLines.forEach((line, index) => checkLine(line, index, options.currency ?? DEFAULT_INSTALLATION_CURRENCY, out));

  const lineTotals = invoice.invoiceLines.map((l) => dec(l.total, 'total'));
  const taxByType = new Map<string, bigint>();
  for (const line of invoice.invoiceLines) {
    for (const item of line.taxableItems) {
      taxByType.set(item.taxType, add(taxByType.get(item.taxType) ?? 0n, dec(item.amount, 'tax amount')));
    }
  }
  const within = (a: bigint, b: bigint) => absolute(a - b) <= TOLERANCE;

  if (!within(dec(invoice.totalSalesAmount, 'totalSalesAmount'), sum(invoice.invoiceLines.map((l) => dec(l.salesTotal, 'salesTotal'))))) {
    fail('invoice.totalSalesAmount.mismatch', 'totalSalesAmount', 'The sales total is not the sum of the line sales totals');
  }
  if (!within(dec(invoice.totalDiscountAmount, 'totalDiscountAmount'), sum(invoice.invoiceLines.map((l) => dec(l.discount.amount, 'discount'))))) {
    fail('invoice.totalDiscountAmount.mismatch', 'totalDiscountAmount', 'The discount total is not the sum of the line discounts');
  }
  if (!within(dec(invoice.netAmount, 'netAmount'), sum(invoice.invoiceLines.map((l) => dec(l.netTotal, 'netTotal'))))) {
    fail('invoice.netAmount.mismatch', 'netAmount', 'The net amount is not the sum of the line net totals');
  }
  if (!within(dec(invoice.totalAmount, 'totalAmount'), subtract(sum(lineTotals), dec(invoice.extraDiscountAmount, 'extraDiscountAmount')))) {
    fail('invoice.totalAmount.mismatch', 'totalAmount', 'The total is not the sum of the line totals less the extra discount');
  }
  if (invoice.taxTotals.length !== taxByType.size) {
    fail('invoice.taxTotals.missing', 'taxTotals', 'Every tax type used on a line needs one total');
  }
  for (const total of invoice.taxTotals) {
    const expected = taxByType.get(total.taxType);
    if (expected === undefined) {
      fail('invoice.taxTotals.unknown', 'taxTotals', `Tax total ${total.taxType} is not used on any line`);
      continue;
    }
    if (!within(dec(total.amount, 'tax total'), expected)) {
      fail('invoice.taxTotals.mismatch', 'taxTotals', `The ${total.taxType} total is not the sum of its line amounts`);
    }
  }
  return out;
}
