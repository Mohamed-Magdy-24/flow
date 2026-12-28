/** The states an ETA invoice document moves through, as values. */
export const EtaDocumentStatus = {
  Generated: 'generated', Signed: 'signed', Submitted: 'submitted', Accepted: 'accepted',
  Rejected: 'rejected', Invalid: 'invalid', Failed: 'failed',
} as const;
export type EtaDocumentStatus = (typeof EtaDocumentStatus)[keyof typeof EtaDocumentStatus];
/** The states a submission answer can leave the document in. */
export type EtaSubmittedStatus = Extract<EtaDocumentStatus, typeof EtaDocumentStatus.Submitted | typeof EtaDocumentStatus.Accepted | typeof EtaDocumentStatus.Rejected>;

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

export interface TaxTypeRule {
  readonly kind: 'percentage' | 'fixed';
  readonly addsToLineTotal: boolean;
}

export const ETA_TAX_TYPES: { readonly [code: string]: TaxTypeRule } = {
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

export function etaDateTime(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export function optional(value: string | null | undefined): string | undefined {
  if (value === null || value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}
