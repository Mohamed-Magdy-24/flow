import type pg from 'pg';

export interface AttachmentRow {
  id: string;
  documentId: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  storageKey: string;
  sha256: string;
  uploadedBy: string;
  uploadedByName: string;
  /** The named slot of the paper type this file fills, when it was uploaded into one. */
  slotKey: string | null;
  createdAt: string;
}

const SELECT = `
  SELECT a.id, a.document_id AS "documentId", a.file_name AS "fileName", a.mime_type AS "mimeType",
         a.byte_size AS "byteSize", a.storage_key AS "storageKey", a.sha256,
         a.uploaded_by AS "uploadedBy", u.full_name AS "uploadedByName", a.slot_key AS "slotKey",
         a.created_at AS "createdAt"
  FROM attachments a JOIN users u ON u.id = a.uploaded_by`;

export class AttachmentRepository {
  async insert(
    db: pg.Pool | pg.PoolClient,
    row: { documentId: string; fileName: string; mimeType: string; byteSize: number; storageKey: string; sha256: string; uploadedBy: string; slotKey?: string | null },
  ): Promise<AttachmentRow> {
    const r = await db.query(
      `INSERT INTO attachments (document_id, file_name, mime_type, byte_size, storage_key, sha256, uploaded_by, slot_key)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id, created_at AS "createdAt"`,
      [row.documentId, row.fileName, row.mimeType, row.byteSize, row.storageKey, row.sha256, row.uploadedBy, row.slotKey ?? null],
    );
    return { ...row, slotKey: row.slotKey ?? null, id: r.rows[0].id, createdAt: r.rows[0].createdAt, uploadedByName: '' };
  }

  /** A stored copy with this exact content, if one is already on record. */
  async findBySha(db: pg.Pool | pg.PoolClient, sha256: string): Promise<{ storageKey: string; byteSize: number } | null> {
    const r = await db.query(
      `SELECT a.storage_key AS "storageKey", a.byte_size AS "byteSize" FROM attachments a WHERE a.sha256 = $1 LIMIT 1`,
      [sha256],
    );
    return r.rows[0] ?? null;
  }

  /** Attachments of a document, oldest first, at most `limit` rows. */
  async listByDocument(db: pg.Pool | pg.PoolClient, documentId: string, limit: number): Promise<AttachmentRow[]> {
    const r = await db.query(`${SELECT} WHERE a.document_id = $1 ORDER BY a.created_at LIMIT $2`, [documentId, limit]);
    return r.rows;
  }

  async find(db: pg.Pool | pg.PoolClient, id: string): Promise<AttachmentRow | null> {
    const r = await db.query(`${SELECT} WHERE a.id = $1`, [id]);
    return r.rows[0] ?? null;
  }
}
