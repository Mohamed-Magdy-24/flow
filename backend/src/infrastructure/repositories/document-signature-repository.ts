import type { Db } from '../db/pool.js';

export interface SignatureRecord {
  documentId: string;
  stepNo: number;
  revision: number;
  signerId: string;
  onBehalfOf: string | null;
  mime: string;
  bytes: Buffer;
}

export interface SignatureMark {
  stepNo: number;
  revision: number;
  signerName: string;
  signedAt: Date;
}

export interface SignatureImage {
  mime: string;
  bytes: Buffer;
}

/** The signature an approver gave at a stage, kept with the document for good. */
export class DocumentSignatureRepository {
  async record(db: Db, p: SignatureRecord): Promise<void> {
    await db.query(
      `INSERT INTO document_signatures (document_id, step_no, revision, signer_id, on_behalf_of, mime, image)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (document_id, revision, step_no)
       DO UPDATE SET signer_id = $4, on_behalf_of = $5, mime = $6, image = $7, signed_at = now()`,
      [p.documentId, p.stepNo, p.revision, p.signerId, p.onBehalfOf, p.mime, p.bytes],
    );
  }

  async image(db: Db, documentId: string, stepNo: number, revision: number): Promise<SignatureImage | null> {
    const r = await db.query(
      'SELECT mime, image FROM document_signatures WHERE document_id = $1 AND step_no = $2 AND revision = $3',
      [documentId, stepNo, revision],
    );
    const row = r.rows[0];
    return row ? { mime: row.mime, bytes: row.image } : null;
  }

  /** Who signed which stage of the document, newest revision last. */
  async marks(db: Db, documentId: string): Promise<SignatureMark[]> {
    const r = await db.query(
      `SELECT sig.step_no, sig.revision, u.full_name AS signer_name, sig.signed_at
       FROM document_signatures sig JOIN users u ON u.id = sig.signer_id
       WHERE sig.document_id = $1 ORDER BY sig.revision, sig.step_no`,
      [documentId],
    );
    return r.rows.map((x) => ({ stepNo: x.step_no, revision: x.revision, signerName: x.signer_name, signedAt: x.signed_at }));
  }
}
