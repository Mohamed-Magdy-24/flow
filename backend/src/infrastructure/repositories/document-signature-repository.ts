import type { Db } from '../db/pool.js';

export interface SignatureRecord {
  documentId: string;
  stepNo: number;
  revision: number;
  signerId: string;
  onBehalfOf: string | null;
  mime: string;
  bytes: Buffer;
  /** The signer's name, Flow ID and position at the moment of signing, kept with the mark. */
  signerName: string;
  signerPublicId: string;
  signerRoleCode: string;
}

export interface SignatureMark {
  signerId: string;
  stepNo: number;
  revision: number;
  signerName: string;
  signerPublicId: string;
  signerRoleCode: string | null;
  onBehalfName: string | null;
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
      `INSERT INTO document_signatures (document_id, step_no, revision, signer_id, on_behalf_of, mime, image, signer_name, signer_public_id, signer_role_code)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (document_id, revision, step_no)
       DO UPDATE SET signer_id = $4, on_behalf_of = $5, mime = $6, image = $7, signer_name = $8, signer_public_id = $9, signer_role_code = $10, signed_at = now()`,
      [p.documentId, p.stepNo, p.revision, p.signerId, p.onBehalfOf, p.mime, p.bytes, p.signerName, p.signerPublicId, p.signerRoleCode],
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

  /** Who signed which stage of the document, with the identity they signed under, newest revision last. */
  async marks(db: Db, documentId: string): Promise<SignatureMark[]> {
    const r = await db.query(
      `SELECT sig.step_no, sig.revision, sig.signer_id, COALESCE(sig.signer_name, u.full_name) AS signer_name,
              COALESCE(sig.signer_public_id, u.public_id) AS signer_public_id, sig.signer_role_code,
              ou.full_name AS on_behalf_name, sig.signed_at
       FROM document_signatures sig
       JOIN users u ON u.id = sig.signer_id
       LEFT JOIN users ou ON ou.id = sig.on_behalf_of
       WHERE sig.document_id = $1 ORDER BY sig.revision, sig.step_no`,
      [documentId],
    );
    return r.rows.map((x) => ({
      signerId: x.signer_id,
      stepNo: x.step_no,
      revision: x.revision,
      signerName: x.signer_name,
      signerPublicId: x.signer_public_id,
      signerRoleCode: x.signer_role_code ?? null,
      onBehalfName: x.on_behalf_name ?? null,
      signedAt: x.signed_at,
    }));
  }
}
