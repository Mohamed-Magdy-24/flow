import { add, multiply, parseDecimal, percentOf, subtract, sum, toJsonNumber } from '../decimal.js';
import { DEFAULT_INSTALLATION_CURRENCY } from '../../currency.js';
import { optional, taxTypeRule, ETA_DOCUMENT_TYPE, ETA_DOCUMENT_VERSION, etaDateTime } from './invoice-types.js';
import type { EtaAddress, InvoiceLineInput, BuiltLine, EtaTaxableItem, EtaInvoiceLine, EtaInvoice, InvoiceInput } from './invoice-types.js';

export function addressOf(source: Omit<EtaAddress, 'branchID'>, branchID?: string): EtaAddress {
  const address: EtaAddress = {
    country: source.country,
    governate: source.governate,
    regionCity: source.regionCity,
    street: source.street,
    buildingNumber: source.buildingNumber,
  };
  if (branchID !== undefined) address.branchID = branchID;
  const postalCode = optional(source.postalCode);
  if (postalCode) address.postalCode = postalCode;
  const floor = optional(source.floor);
  if (floor) address.floor = floor;
  const room = optional(source.room);
  if (room) address.room = room;
  const landmark = optional(source.landmark);
  if (landmark) address.landmark = landmark;
  const additionalInformation = optional(source.additionalInformation);
  if (additionalInformation) address.additionalInformation = additionalInformation;
  return address;
}

export function buildLine(input: InvoiceLineInput, lineNo: number, currency: string = DEFAULT_INSTALLATION_CURRENCY): BuiltLine {
  const rule = taxTypeRule(input.taxCode);
  const quantity = parseDecimal(input.quantity, `line ${lineNo} quantity`);
  const unitPrice = parseDecimal(input.unitPrice, `line ${lineNo} unit price`);
  if (quantity <= 0n) throw new Error(`line ${lineNo} quantity must be greater than zero`);

  const salesTotal = multiply(quantity, unitPrice);

  const discountRate = optional(input.discountRate) ? parseDecimal(input.discountRate as string, `line ${lineNo} discount rate`) : null;
  const discountAmount =
    optional(input.discountAmount) !== undefined
      ? parseDecimal(input.discountAmount as string, `line ${lineNo} discount amount`)
      : discountRate !== null
        ? percentOf(salesTotal, discountRate)
        : 0n;
  if (discountAmount > salesTotal) throw new Error(`line ${lineNo} discount is larger than the line`);
  const netTotal = subtract(salesTotal, discountAmount);

  const rate = parseDecimal(input.taxRate, `line ${lineNo} tax rate`);
  let taxAmount: bigint;
  if (rule.kind === 'fixed') {
    if (rate !== 0n) throw new Error(`line ${lineNo}: ETA requires a zero rate on a fixed-amount tax`);
    if (optional(input.fixedTaxAmount) === undefined) throw new Error(`line ${lineNo} needs the fixed tax amount for ${input.taxCode}`);
    taxAmount = parseDecimal(input.fixedTaxAmount as string, `line ${lineNo} fixed tax amount`);
  } else {
    taxAmount = percentOf(netTotal, rate);
  }

  const subType = optional(input.taxSubtype);
  const taxableItem: EtaTaxableItem = {
    taxType: input.taxCode,
    ...(subType ? { subType } : {}),
    rate: toJsonNumber(rate),
    amount: toJsonNumber(taxAmount),
  };

  const lineTotal = rule.addsToLineTotal ? add(netTotal, taxAmount) : subtract(netTotal, taxAmount);

  const line: EtaInvoiceLine = {
    description: input.description.trim(),
    itemType: input.itemType,
    itemCode: input.itemCode.trim(),
    unitType: input.unitType.trim(),
    quantity: toJsonNumber(quantity),
    ...(optional(input.internalCode) ? { internalCode: optional(input.internalCode) as string } : {}),
    unitValue: { currencySold: currency, amountEGP: toJsonNumber(unitPrice) },
    salesTotal: toJsonNumber(salesTotal),
    discount: { rate: toJsonNumber(discountRate ?? 0n), amount: toJsonNumber(discountAmount) },
    netTotal: toJsonNumber(netTotal),
    itemsDiscount: 0,
    totalTaxableFees: 0,
    valueDifference: 0,
    total: toJsonNumber(lineTotal),
    taxableItems: [taxableItem],
  };

  return {
    line,
    taxAmounts: new Map([[input.taxCode, taxAmount]]),
    total: lineTotal,
    salesTotal,
    discountAmount,
    netTotal,
  };
}

export interface BuiltInvoice {
  /** The document ETA receives, before any signature is attached. */
  readonly invoice: EtaInvoice;
  /** The exact total, kept as a decimal so it can be compared with the paper's own amount. */
  readonly total: bigint;
  readonly netTotal: bigint;
  readonly taxTotals: ReadonlyMap<string, bigint>;
}

export function buildEtaInvoice(input: InvoiceInput): BuiltInvoice {
  if (input.lines.length === 0) throw new Error('An invoice needs at least one line');

  const built = input.lines.map((line, index) => buildLine(line, index + 1, input.currency ?? DEFAULT_INSTALLATION_CURRENCY));
  const taxByType = new Map<string, bigint>();
  for (const item of built) {
    for (const [code, amount] of item.taxAmounts) taxByType.set(code, add(taxByType.get(code) ?? 0n, amount));
  }

  const extraDiscount = 0n;
  const totalAmount = subtract(sum(built.map((b) => b.total)), extraDiscount);

  const invoice: EtaInvoice = {
    issuer: {
      type: 'B',
      id: input.issuer.rin,
      name: input.issuer.name,
      address: addressOf(input.issuer.address, input.issuer.branchId),
    },
    receiver: {
      type: input.receiver.type,
      id: input.receiver.id,
      name: input.receiver.name,
      address: addressOf(input.receiver.address),
    },
    documentType: ETA_DOCUMENT_TYPE,
    documentTypeVersion: ETA_DOCUMENT_VERSION,
    dateTimeIssued: etaDateTime(input.issuedAt),
    taxpayerActivityCode: input.issuer.activityCode,
    internalID: input.internalId,
    ...(optional(input.paymentTerms) ? { payment: { terms: optional(input.paymentTerms) as string } } : {}),
    invoiceLines: built.map((b) => b.line),
    totalSalesAmount: toJsonNumber(sum(built.map((b) => b.salesTotal))),
    totalDiscountAmount: toJsonNumber(sum(built.map((b) => b.discountAmount))),
    netAmount: toJsonNumber(sum(built.map((b) => b.netTotal))),
    taxTotals: [...taxByType.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([taxType, amount]) => ({ taxType, amount: toJsonNumber(amount) })),
    totalAmount: toJsonNumber(totalAmount),
    extraDiscountAmount: toJsonNumber(extraDiscount),
    totalItemsDiscountAmount: 0,
  };

  return { invoice, total: totalAmount, netTotal: sum(built.map((b) => b.netTotal)), taxTotals: taxByType };
}
