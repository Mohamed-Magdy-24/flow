import type { Db } from '../../db/pool.js';
import { EtaRepository } from './part_0.js';
import { iso } from './part_3.js';

const __proto_EtaRepository_party: EtaRepository['party'] = async function(this: EtaRepository, db: Db, documentId: string) {
    const r = await db.query(
      `SELECT receiver_type, receiver_id, receiver_name, country, governate, region_city, street, building_number,
              postal_code, floor, room, landmark, additional_information, payment_terms, invoice_date
       FROM document_invoice_parties WHERE document_id = $1`,
      [documentId],
    );
    const row = r.rows[0];
    if (!row) return null;
    return {
      receiverType: row.receiver_type as 'B' | 'P' | 'F',
      receiverId: row.receiver_id as string,
      receiverName: row.receiver_name as string,
      country: row.country as string,
      governate: row.governate as string,
      regionCity: row.region_city as string,
      street: row.street as string,
      buildingNumber: row.building_number as string,
      postalCode: (row.postal_code as string | null) ?? null,
      floor: (row.floor as string | null) ?? null,
      room: (row.room as string | null) ?? null,
      landmark: (row.landmark as string | null) ?? null,
      additionalInformation: (row.additional_information as string | null) ?? null,
      paymentTerms: (row.payment_terms as string | null) ?? null,
      invoiceDate: row.invoice_date instanceof Date ? (row.invoice_date as Date).toISOString().slice(0, 10) : (row.invoice_date as string),
    };
  };
try { EtaRepository.prototype.party = __proto_EtaRepository_party; } catch { queueMicrotask(() => { EtaRepository.prototype.party = __proto_EtaRepository_party; }); }

const __proto_EtaRepository_document: EtaRepository['document'] = async function(this: EtaRepository, db: Db, documentId: string) {
    const r = await db.query(
      `SELECT document_id, internal_uuid, environment, status, payload, canonical_hash, signature, eta_uuid,
              eta_long_id, eta_submission_uuid, generated_at, signed_at, submitted_at
       FROM eta_documents WHERE document_id = $1`,
      [documentId],
    );
    const row = r.rows[0];
    if (!row) return null;
    return {
      documentId: row.document_id as string,
      internalUuid: row.internal_uuid as string,
      environment: row.environment as 'preproduction' | 'production',
      status: row.status as EtaDocumentRow['status'],
      payload: row.payload as string,
      canonicalHash: (row.canonical_hash as string | null) ?? null,
      signature: (row.signature as EtaDocumentRow['signature']) ?? null,
      etaUuid: (row.eta_uuid as string | null) ?? null,
      etaLongId: (row.eta_long_id as string | null) ?? null,
      etaSubmissionUuid: (row.eta_submission_uuid as string | null) ?? null,
      generatedAt: iso(row.generated_at as Date) as string,
      signedAt: iso(row.signed_at as Date | null),
      submittedAt: iso(row.submitted_at as Date | null),
    };
  };
try { EtaRepository.prototype.document = __proto_EtaRepository_document; } catch { queueMicrotask(() => { EtaRepository.prototype.document = __proto_EtaRepository_document; }); }

const __proto_EtaRepository_lines: EtaRepository['lines'] = async function(this: EtaRepository, db: Db, documentId: string) {
    const r = await db.query(
      `SELECT line_no, description, item_type, item_code, unit_type, quantity, unit_price, discount_rate,
              discount_amount, tax_code, tax_subtype, tax_rate, fixed_tax_amount, internal_code
       FROM document_invoice_lines WHERE document_id = $1 ORDER BY line_no`,
      [documentId],
    );
    return r.rows.map((row) => ({
      lineNo: row.line_no as number,
      description: row.description as string,
      itemType: row.item_type as 'EGS' | 'GS1',
      itemCode: row.item_code as string,
      unitType: row.unit_type as string,
      quantity: row.quantity as string,
      unitPrice: row.unit_price as string,
      discountRate: (row.discount_rate as string | null) ?? null,
      discountAmount: (row.discount_amount as string | null) ?? null,
      taxCode: row.tax_code as string,
      taxSubtype: row.tax_subtype as string,
      taxRate: row.tax_rate as string,
      fixedTaxAmount: (row.fixed_tax_amount as string | null) ?? null,
      internalCode: (row.internal_code as string | null) ?? null,
    }));
  };
try { EtaRepository.prototype.lines = __proto_EtaRepository_lines; } catch { queueMicrotask(() => { EtaRepository.prototype.lines = __proto_EtaRepository_lines; }); }

export interface EtaProfileRow {
  siteId: string;
  rin: string;
  name: string;
  activityCode: string;
  branchId: string;
  serialPrefix: string | null;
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
  clientId: string | null;
  clientSecretSealed: string | null;
  environment: 'preproduction' | 'production';
  verificationUrlTemplate: string | null;
  updatedAt: string;
}

export interface EtaTaxCodeRow {
  code: string;
  subtype: string;
  nameEn: string;
  nameAr: string;
  rate: string;
  active: boolean;
}

export interface EtaPartyRow {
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
}

export interface EtaLineRow {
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

export interface EtaDocumentRow {
  documentId: string;
  internalUuid: string;
  environment: 'preproduction' | 'production';
  status: 'generated' | 'signed' | 'submitted' | 'accepted' | 'rejected' | 'invalid' | 'failed';
  /** The document JSON exactly as it was signed. */
  payload: string;
  canonicalHash: string | null;
  signature: { type: 'I'; value: string; certificateThumbprint?: string; signedAt?: string } | null;
  etaUuid: string | null;
  etaLongId: string | null;
  etaSubmissionUuid: string | null;
  generatedAt: string;
  signedAt: string | null;
  submittedAt: string | null;
}
