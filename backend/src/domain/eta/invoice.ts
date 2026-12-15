import { add, multiply, parseDecimal, percentOf, subtract, sum, toJsonNumber } from './decimal.js';
import { DEFAULT_INSTALLATION_CURRENCY } from '../currency.js';

/**
 * The ETA invoice document, version 1.0, as ETA publishes it
 * (sdk.invoicing.eta.gov.eg/documents/invoice-v1-0/, retrieved 2026-12-14).
 *
 * Everything here is derived from two sources and nothing else: the paper (receiver, line items,
 * quantities, prices, the date) and the company's own configuration (the issuer identity, the
 * activity code, and the tax code and rate this factory charges). There is no default tax rate, no
 * placeholder issuer and no fallback activity code anywhere in this file.
 */

export const ETA_DOCUMENT_TYPE = 'I';
export const ETA_DOCUMENT_VERSION = '1.0';

export interface EtaAddress {
  branchID?: string;
  country: string;
  governate: string;
  regionCity: string;
  street: string;
  buildingNumber: string;
  postalCode?: string;
  floor?: string;
  room?: string;
  landmark?: string;
  additionalInformation?: string;
}

export interface EtaParty {
  type: 'B' | 'P' | 'F';
  id: string;
  name: string;
  address: EtaAddress;
}

export interface EtaTaxableItem {
  taxType: string;
  subType?: string;
  rate: number;
  amount: number;
}

export interface EtaInvoiceLine {
  description: string;
  itemType: 'EGS' | 'GS1';
  itemCode: string;
  unitType: string;
  quantity: number;
  internalCode?: string;
  unitValue: { currencySold: string; amountEGP: number };
  salesTotal: number;
  discount: { rate: number; amount: number };
  netTotal: number;
  itemsDiscount: number;
  totalTaxableFees: number;
  valueDifference: number;
  total: number;
  taxableItems: EtaTaxableItem[];
}

export interface EtaInvoice {
  issuer: EtaParty;
  receiver: EtaParty;
  documentType: typeof ETA_DOCUMENT_TYPE;
  documentTypeVersion: typeof ETA_DOCUMENT_VERSION;
  dateTimeIssued: string;
  taxpayerActivityCode: string;
  internalID: string;
  payment?: { terms: string };
  invoiceLines: EtaInvoiceLine[];
  totalSalesAmount: number;
  totalDiscountAmount: number;
  netAmount: number;
  taxTotals: { taxType: string; amount: number }[];
  totalAmount: number;
  extraDiscountAmount: number;
  totalItemsDiscountAmount: number;
}

/**
 * What each ETA tax type does to a line, from ETA's published tax type table
 * (sdk.invoicing.eta.gov.eg/codes/tax-types/, retrieved 2026-12-14) and ETA's published calculation
 * rules (sdk.invoicing.eta.gov.eg/document-validation-rules/): the withholding tax (T4) is deducted
 * from the line total, every other taxable item is added to it, and the non-taxable types T13–T20
 * are not implemented here, so a line that uses one is refused rather than guessed at.
 */
export interface TaxTypeRule {
  readonly kind: 'percentage' | 'fixed';
  readonly addsToLineTotal: boolean;
}

export const ETA_TAX_TYPES: Readonly<Record<string, TaxTypeRule>> = {
  T1: { kind: 'percentage', addsToLineTotal: true },
  T2: { kind: 'percentage', addsToLineTotal: true },
  T3: { kind: 'fixed', addsToLineTotal: true },
  T4: { kind: 'percentage', addsToLineTotal: false },
  T5: { kind: 'percentage', addsToLineTotal: true },
  T6: { kind: 'fixed', addsToLineTotal: true },
  T7: { kind: 'percentage', addsToLineTotal: true },
  T8: { kind: 'percentage', addsToLineTotal: true },
  T9: { kind: 'percentage', addsToLineTotal: true },
  T10: { kind: 'percentage', addsToLineTotal: true },
  T11: { kind: 'percentage', addsToLineTotal: true },
  T12: { kind: 'percentage', addsToLineTotal: true },
};

export function taxTypeRule(code: string): TaxTypeRule {
  const rule = ETA_TAX_TYPES[code];
  if (!rule) {
    throw new Error(
      `Tax type ${code} is not supported by this build: ETA's non-taxable fee types T13–T20 are not implemented, and an unknown code is never sent to ETA`,
    );
  }
  return rule;
}

export interface IssuerProfile {
  rin: string;
  name: string;
  activityCode: string;
  branchId: string;
  address: Omit<EtaAddress, 'branchID'>;
}

export interface ReceiverInput {
  type: 'B' | 'P' | 'F';
  id: string;
  name: string;
  address: Omit<EtaAddress, 'branchID'>;
}

export interface InvoiceLineInput {
  description: string;
  itemType: 'EGS' | 'GS1';
  itemCode: string;
  unitType: string;
  quantity: string;
  unitPrice: string;
  discountRate?: string | null;
  discountAmount?: string | null;
  taxCode: string;
  taxSubtype?: string | null;
  taxRate: string;
  fixedTaxAmount?: string | null;
  internalCode?: string | null;
}

export interface InvoiceInput {
  /**
   * The installation currency, written as each line's currencySold. ETA settles in its own
   * currency (the amountEGP field is ETA's schema name for the unit price); a foreign-currency
   * line would also need amountSold and an exchange rate, which this build does not send, so an
   * installation that issues ETA invoices keeps the default. See INSTALLATION_CURRENCY.
   */
  currency?: string;
  issuer: IssuerProfile;
  receiver: ReceiverInput;
  issuedAt: Date;
  internalId: string;
  lines: readonly InvoiceLineInput[];
  paymentTerms?: string | null;
}

export interface BuiltLine {
  readonly line: EtaInvoiceLine;
  readonly taxAmounts: ReadonlyMap<string, bigint>;
  readonly total: bigint;
  readonly salesTotal: bigint;
  readonly discountAmount: bigint;
  readonly netTotal: bigint;
}

/** ETA wants the issue time in UTC, to the second. */
export function etaDateTime(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function optional(value: string | null | undefined): string | undefined {
  if (value === null || value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

/** Address fields ETA treats as optional are left out when the company has not filled them in. */
function addressOf(source: Omit<EtaAddress, 'branchID'>, branchID?: string): EtaAddress {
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

/**
 * Builds one invoice line: sales total, discount, net total, the tax on the line, and the line
 * total. The arithmetic is the exact arithmetic ETA documents, done on integers of 1/100000.
 */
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

/** Builds the document ETA receives, before any signature is attached. */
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
