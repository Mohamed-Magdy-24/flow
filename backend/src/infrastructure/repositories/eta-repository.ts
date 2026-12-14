import type pg from 'pg';
import type { Db } from '../db/pool.js';

/** One factory's ETA identity, as an administrator entered it. The client secret is sealed, never plain. */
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

export interface EtaSubmissionRow {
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

const iso = (value: Date | string | null): string | null =>
  value === null ? null : value instanceof Date ? value.toISOString() : value;

/**
 * All of the ETA tables in one place: the configuration a factory enters, the invoice data read off
 * a paper, and the document Flow built with the record of what ETA answered.
 */
export class EtaRepository {
  async profile(db: Db, siteId: string): Promise<EtaProfileRow | null> {
    const r = await db.query(
      `SELECT site_id, taxpayer_rin, taxpayer_name, taxpayer_activity_code, branch_id, serial_prefix, country, governate,
              region_city, street, building_number, postal_code, floor, room, landmark, additional_information,
              client_id, client_secret_sealed, environment, verification_url_template, updated_at
       FROM eta_issuer_profiles WHERE site_id = $1`,
      [siteId],
    );
    const row = r.rows[0];
    if (!row) return null;
    return {
      siteId: row.site_id as string,
      rin: row.taxpayer_rin as string,
      name: row.taxpayer_name as string,
      activityCode: row.taxpayer_activity_code as string,
      branchId: row.branch_id as string,
      serialPrefix: (row.serial_prefix as string | null) ?? null,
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
      clientId: (row.client_id as string | null) ?? null,
      clientSecretSealed: (row.client_secret_sealed as string | null) ?? null,
      environment: row.environment as 'preproduction' | 'production',
      verificationUrlTemplate: (row.verification_url_template as string | null) ?? null,
      updatedAt: iso(row.updated_at as Date) as string,
    };
  }

  async saveProfile(tx: Db, siteId: string, input: Omit<EtaProfileRow, 'siteId' | 'updatedAt'>, updatedBy: string): Promise<void> {
    await tx.query(
      `INSERT INTO eta_issuer_profiles (
         site_id, taxpayer_rin, taxpayer_name, taxpayer_activity_code, branch_id, serial_prefix, country, governate, region_city,
         street, building_number, postal_code, floor, room, landmark, additional_information, client_id,
         client_secret_sealed, environment, verification_url_template, updated_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
       ON CONFLICT (site_id) DO UPDATE SET
         taxpayer_rin = EXCLUDED.taxpayer_rin,
         taxpayer_name = EXCLUDED.taxpayer_name,
         taxpayer_activity_code = EXCLUDED.taxpayer_activity_code,
         branch_id = EXCLUDED.branch_id,
         serial_prefix = EXCLUDED.serial_prefix,
         country = EXCLUDED.country,
         governate = EXCLUDED.governate,
         region_city = EXCLUDED.region_city,
         street = EXCLUDED.street,
         building_number = EXCLUDED.building_number,
         postal_code = EXCLUDED.postal_code,
         floor = EXCLUDED.floor,
         room = EXCLUDED.room,
         landmark = EXCLUDED.landmark,
         additional_information = EXCLUDED.additional_information,
         client_id = EXCLUDED.client_id,
         client_secret_sealed = EXCLUDED.client_secret_sealed,
         environment = EXCLUDED.environment,
         verification_url_template = EXCLUDED.verification_url_template,
         updated_by = EXCLUDED.updated_by,
         updated_at = now()`,
      [
        siteId,
        input.rin,
        input.name,
        input.activityCode,
        input.branchId,
        input.serialPrefix,
        input.country,
        input.governate,
        input.regionCity,
        input.street,
        input.buildingNumber,
        input.postalCode,
        input.floor,
        input.room,
        input.landmark,
        input.additionalInformation,
        input.clientId,
        input.clientSecretSealed,
        input.environment,
        input.verificationUrlTemplate,
        updatedBy,
      ],
    );
  }

  async taxCodes(db: Db, siteId: string): Promise<EtaTaxCodeRow[]> {
    const r = await db.query(
      `SELECT code, subtype, name_en, name_ar, rate, active FROM eta_tax_codes WHERE site_id = $1 ORDER BY code, subtype`,
      [siteId],
    );
    return r.rows.map((row) => ({
      code: row.code as string,
      subtype: row.subtype as string,
      nameEn: row.name_en as string,
      nameAr: row.name_ar as string,
      rate: row.rate as string,
      active: row.active as boolean,
    }));
  }

  async taxCode(db: Db, siteId: string, code: string, subtype: string): Promise<EtaTaxCodeRow | null> {
    const r = await db.query(
      `SELECT code, subtype, name_en, name_ar, rate, active FROM eta_tax_codes WHERE site_id = $1 AND code = $2 AND subtype = $3`,
      [siteId, code, subtype],
    );
    const row = r.rows[0];
    if (!row) return null;
    return {
      code: row.code as string,
      subtype: row.subtype as string,
      nameEn: row.name_en as string,
      nameAr: row.name_ar as string,
      rate: row.rate as string,
      active: row.active as boolean,
    };
  }

  async saveTaxCode(tx: Db, siteId: string, input: EtaTaxCodeRow): Promise<void> {
    await tx.query(
      `INSERT INTO eta_tax_codes (site_id, code, subtype, name_en, name_ar, rate, active)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (site_id, code, subtype) DO UPDATE SET
         name_en = EXCLUDED.name_en, name_ar = EXCLUDED.name_ar, rate = EXCLUDED.rate,
         active = EXCLUDED.active, updated_at = now()`,
      [siteId, input.code, input.subtype, input.nameEn, input.nameAr, input.rate, input.active],
    );
  }

  async deleteTaxCode(tx: Db, siteId: string, code: string, subtype: string): Promise<boolean> {
    const r = await tx.query('DELETE FROM eta_tax_codes WHERE site_id = $1 AND code = $2 AND subtype = $3', [siteId, code, subtype]);
    return (r.rowCount ?? 0) > 0;
  }

  async party(db: Db, documentId: string): Promise<EtaPartyRow | null> {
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
  }

  async saveParty(tx: Db, documentId: string, input: EtaPartyRow, updatedBy: string): Promise<void> {
    await tx.query(
      `INSERT INTO document_invoice_parties (
         document_id, receiver_type, receiver_id, receiver_name, country, governate, region_city, street,
         building_number, postal_code, floor, room, landmark, additional_information, payment_terms, invoice_date, updated_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       ON CONFLICT (document_id) DO UPDATE SET
         receiver_type = EXCLUDED.receiver_type, receiver_id = EXCLUDED.receiver_id,
         receiver_name = EXCLUDED.receiver_name, country = EXCLUDED.country, governate = EXCLUDED.governate,
         region_city = EXCLUDED.region_city, street = EXCLUDED.street, building_number = EXCLUDED.building_number,
         postal_code = EXCLUDED.postal_code, floor = EXCLUDED.floor, room = EXCLUDED.room, landmark = EXCLUDED.landmark,
         additional_information = EXCLUDED.additional_information, payment_terms = EXCLUDED.payment_terms,
         invoice_date = EXCLUDED.invoice_date, updated_by = EXCLUDED.updated_by, updated_at = now()`,
      [
        documentId,
        input.receiverType,
        input.receiverId,
        input.receiverName,
        input.country,
        input.governate,
        input.regionCity,
        input.street,
        input.buildingNumber,
        input.postalCode,
        input.floor,
        input.room,
        input.landmark,
        input.additionalInformation,
        input.paymentTerms,
        input.invoiceDate,
        updatedBy,
      ],
    );
  }

  async lines(db: Db, documentId: string): Promise<EtaLineRow[]> {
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
  }

  async replaceLines(tx: Db, documentId: string, lines: readonly EtaLineRow[]): Promise<void> {
    await tx.query('DELETE FROM document_invoice_lines WHERE document_id = $1', [documentId]);
    for (const line of lines) {
      await tx.query(
        `INSERT INTO document_invoice_lines (
           document_id, line_no, description, item_type, item_code, unit_type, quantity, unit_price,
           discount_rate, discount_amount, tax_code, tax_subtype, tax_rate, fixed_tax_amount, internal_code)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
        [
          documentId,
          line.lineNo,
          line.description,
          line.itemType,
          line.itemCode,
          line.unitType,
          line.quantity,
          line.unitPrice,
          line.discountRate,
          line.discountAmount,
          line.taxCode,
          line.taxSubtype,
          line.taxRate,
          line.fixedTaxAmount,
          line.internalCode,
        ],
      );
    }
  }

  async document(db: Db, documentId: string): Promise<EtaDocumentRow | null> {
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
  }

  /** Writes the freshly built document. Refused by the caller when a signed document already exists. */
  async saveGenerated(
    tx: Db,
    input: {
      documentId: string;
      internalUuid: string;
      environment: 'preproduction' | 'production';
      payload: string;
      canonicalHash: string;
    },
  ): Promise<void> {
    await tx.query(
      `INSERT INTO eta_documents (document_id, internal_uuid, environment, status, payload, canonical_hash)
       VALUES ($1,$2,$3,'generated',$4,$5)
       ON CONFLICT (document_id) DO UPDATE SET
         internal_uuid = EXCLUDED.internal_uuid, environment = EXCLUDED.environment, status = 'generated',
         payload = EXCLUDED.payload, canonical_hash = EXCLUDED.canonical_hash, signature = NULL,
         eta_uuid = NULL, eta_long_id = NULL, eta_submission_uuid = NULL, generated_at = now(),
         signed_at = NULL, submitted_at = NULL, updated_at = now()`,
      [input.documentId, input.internalUuid, input.environment, input.payload, input.canonicalHash],
    );
  }

  async markSigned(tx: Db, documentId: string, signature: EtaDocumentRow['signature']): Promise<void> {
    await tx.query(
      `UPDATE eta_documents SET status = 'signed', signature = $2, signed_at = now(), updated_at = now()
       WHERE document_id = $1`,
      [documentId, JSON.stringify(signature)],
    );
  }

  async markSubmitted(
    tx: Db,
    documentId: string,
    result: { status: 'submitted' | 'accepted' | 'rejected'; etaUuid: string | null; longId: string | null; submissionUuid: string | null },
  ): Promise<void> {
    await tx.query(
      `UPDATE eta_documents SET status = $2, eta_uuid = COALESCE($3, eta_uuid), eta_long_id = COALESCE($4, eta_long_id),
         eta_submission_uuid = COALESCE($5, eta_submission_uuid), submitted_at = now(), updated_at = now()
       WHERE document_id = $1`,
      [documentId, result.status, result.etaUuid, result.longId, result.submissionUuid],
    );
  }

  async nextAttempt(db: Db, documentId: string): Promise<number> {
    const r = await db.query('SELECT COALESCE(MAX(attempt), 0) + 1 AS next FROM eta_submissions WHERE document_id = $1', [documentId]);
    return r.rows[0]?.next as number;
  }

  async recordSubmission(tx: Db, row: EtaSubmissionRow & { documentId: string }): Promise<void> {
    await tx.query(
      `INSERT INTO eta_submissions (document_id, attempt, environment, http_status, outcome, submission_uuid, eta_uuid,
         long_id, error_code, error_message, correlation_id, responded_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, now())`,
      [
        row.documentId,
        row.attempt,
        row.environment,
        row.httpStatus,
        row.outcome,
        row.submissionUuid,
        row.etaUuid,
        row.longId,
        row.errorCode,
        row.errorMessage,
        row.correlationId,
      ],
    );
  }

  async submissions(db: Db, documentId: string): Promise<EtaSubmissionRow[]> {
    const r = await db.query(
      `SELECT attempt, environment, http_status, outcome, submission_uuid, eta_uuid, long_id, error_code, error_message,
              correlation_id, requested_at
       FROM eta_submissions WHERE document_id = $1 ORDER BY attempt DESC`,
      [documentId],
    );
    return r.rows.map((row) => ({
      attempt: row.attempt as number,
      environment: row.environment as 'preproduction' | 'production',
      httpStatus: (row.http_status as number | null) ?? null,
      outcome: row.outcome as 'accepted' | 'rejected' | 'failed',
      submissionUuid: (row.submission_uuid as string | null) ?? null,
      etaUuid: (row.eta_uuid as string | null) ?? null,
      longId: (row.long_id as string | null) ?? null,
      errorCode: (row.error_code as string | null) ?? null,
      errorMessage: (row.error_message as string | null) ?? null,
      correlationId: (row.correlation_id as string | null) ?? null,
      requestedAt: iso(row.requested_at as Date) as string,
    }));
  }
}

export type EtaDb = Db | pg.Pool;
