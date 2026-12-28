import { __EtaRepository_saveProfile as __delegate_EtaRepository_saveProfile, __EtaRepository_profile as __delegate_EtaRepository_profile, __EtaRepository_saveParty as __delegate_EtaRepository_saveParty, __EtaRepository_replaceLines as __delegate_EtaRepository_replaceLines } from './profile-party-and-line-writes.js';
import { __EtaRepository_party as __delegate_EtaRepository_party, __EtaRepository_document as __delegate_EtaRepository_document, __EtaRepository_lines as __delegate_EtaRepository_lines } from './eta-record-reads.js';
import type { Db } from '../../db/pool.js';
import type { EtaTaxCodeRow, EtaDocumentRow, EtaProfileRow, EtaPartyRow, EtaLineRow } from './eta-record-reads.js';
import { iso } from './submission-row-types.js';
import type { EtaSubmissionRow } from './submission-row-types.js';
import type { EtaSubmittedStatus } from '../../../domain/eta/invoice/invoice-types.js';

export class EtaRepository {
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
    result: { status: EtaSubmittedStatus; etaUuid: string | null; longId: string | null; submissionUuid: string | null },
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

  saveProfile(tx: Db, siteId: string, input: Omit<EtaProfileRow, 'siteId' | 'updatedAt'>, updatedBy: string): Promise<void> { return __delegate_EtaRepository_saveProfile.call(this, tx, siteId, input, updatedBy); }
  profile(db: Db, siteId: string): Promise<EtaProfileRow | null> { return __delegate_EtaRepository_profile.call(this, db, siteId); }
  saveParty(tx: Db, documentId: string, input: EtaPartyRow, updatedBy: string): Promise<void> { return __delegate_EtaRepository_saveParty.call(this, tx, documentId, input, updatedBy); }
  replaceLines(tx: Db, documentId: string, lines: readonly EtaLineRow[]): Promise<void> { return __delegate_EtaRepository_replaceLines.call(this, tx, documentId, lines); }
  party(db: Db, documentId: string): Promise<EtaPartyRow | null> { return __delegate_EtaRepository_party.call(this, db, documentId); }
  document(db: Db, documentId: string): Promise<EtaDocumentRow | null> { return __delegate_EtaRepository_document.call(this, db, documentId); }
  lines(db: Db, documentId: string): Promise<EtaLineRow[]> { return __delegate_EtaRepository_lines.call(this, db, documentId); }
}

