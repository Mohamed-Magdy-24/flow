/** ETA document/QR statuses: the one place the wire literals live; compare against these members. */
export const EtaDocumentStatus = {
  Generated: 'generated', Signed: 'signed', Submitted: 'submitted', Accepted: 'accepted',
  Rejected: 'rejected', Invalid: 'invalid', Failed: 'failed',
} as const;
export type EtaDocumentStatus = typeof EtaDocumentStatus[keyof typeof EtaDocumentStatus];
export const EtaQrStatus = { Pending: 'pending', Ready: 'ready' } as const;
export type EtaQrStatus = typeof EtaQrStatus[keyof typeof EtaQrStatus];

export interface EtaTaxCode {
  code: string;
  subtype: string;
  nameEn: string;
  nameAr: string;
  rate: string;
  active: boolean;
}

export interface EtaReceiver {
  type: 'B' | 'P' | 'F';
  id: string;
  name: string;
  address: {
    country: string;
    governate: string;
    regionCity: string;
    street: string;
    buildingNumber: string;
    postalCode?: string | null;
    floor?: string | null;
    room?: string | null;
    landmark?: string | null;
    additionalInformation?: string | null;
  };
}

export interface EtaLine {
  lineNo: number;
  description: string;
  itemType: 'EGS' | 'GS1';
  itemCode: string;
  unitType: string;
  quantity: string;
  unitPrice: string;
  discountRate: string | null;
  discountAmount: string | null;
  taxCode: string;
  taxSubtype: string;
  taxRate: string;
  fixedTaxAmount: string | null;
  internalCode: string | null;
}

export interface EtaInvoiceState {
  paper: { id: string; siteId: string; number: string | null; status: string; amount: string | null; summary: string; creatorId: string };
  profileConfigured: boolean;
  receiver: {
    receiverType: 'B' | 'P' | 'F';
    receiverId: string;
    receiverName: string;
    country: string;
    governate: string;
    regionCity: string;
    street: string;
    buildingNumber: string;
    postalCode: string | null;
    floor: string | null;
    room: string | null;
    landmark: string | null;
    additionalInformation: string | null;
    paymentTerms: string | null;
    invoiceDate: string;
  } | null;
  lines: EtaLine[];
  document: {
    internalUuid: string;
    status: EtaDocumentStatus;
    environment: 'preproduction' | 'production';
    canonicalHash: string | null;
    signed: boolean;
    etaUuid: string | null;
    etaLongId: string | null;
    submissionUuid: string | null;
    generatedAt: string;
    signedAt: string | null;
    submittedAt: string | null;
    payload: unknown;
    qr: { status: typeof EtaQrStatus.Pending; code: 'awaiting-eta-uuid' | 'no-template' | 'template-invalid' | 'awaiting-long-id'; reason: string } | { status: typeof EtaQrStatus.Ready; value: string; encoding: 'url' };
  } | null;
}

export interface EtaSubmission {
  attempt: number;
  environment: 'preproduction' | 'production';
  httpStatus: number | null;
  outcome: 'accepted' | 'rejected' | 'failed';
  submissionUuid: string | null;
  etaUuid: string | null;
  longId: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  correlationId: string | null;
  requestedAt: string;
}

export interface SourceTestResult {
  ok: boolean;
  diagnosis: 'ok' | 'auth' | 'not_found' | 'tls' | 'unreachable' | 'http' | 'not_odata';
  status: number;
  latencyMs: number;
  message: string;
}

export interface NavArchiveSource {
  integrationId: string;
  sourceId: string;
  name: string;
  entitySet: string;
  authMode: string;
  connectionNameEn: string;
  connectionNameAr: string;
  mine: boolean;
  ownerName: string | null;
  siteId: string | null;
  siteNameEn: string | null;
  siteNameAr: string | null;
}

export interface NavModule extends NavArchiveSource {
  writable: boolean;
}

export interface NavModuleRecord {
  key: string;
  fields: {[key: string]: string};
}

export interface NavArchivePaper {
  key: string;
  title: string;
  date: string | null;
  type: string;
  fields: {[key: string]: string};
}

export interface PortalConnection {
  id: string;
  environment: 'preproduction' | 'production';
  username: string;
  companyName: string | null;
  taxRegistrationNo: string | null;
  siteId: string | null;
  lastCheckedAt: string | null;
  lastError: string | null;
  createdAt: string;
}

export interface PortalPaper {
  uuid: string;
  internalId: string | null;
  type: string | null;
  status: string | null;
  issueDate: string | null;
  receiverName: string | null;
  totalAmount: string | null;
  currency: string | null;
}
