import type { Db } from '../db/pool.js';

export interface OpenReceipt {
  userId: string;
  name: string;
  publicId: string;
  firstOpenedAt: Date;
  lastOpenedAt: Date;
  openCount: number;
}

/**
 * The receipt of a paper being opened: who opened it, the first time, the last time, and how
 * often. Written on every open by the accounts that keep these receipts, read by the same group.
 */
export class DocumentOpenRepository {
  async record(db: Db, documentId: string, userId: string): Promise<void> {
    await db.query(
      `INSERT INTO document_opens (document_id, user_id) VALUES ($1, $2)
       ON CONFLICT (document_id, user_id)
       DO UPDATE SET last_opened_at = now(), open_count = document_opens.open_count + 1`,
      [documentId, userId],
    );
  }

  async list(db: Db, documentId: string): Promise<OpenReceipt[]> {
    const r = await db.query(
      `SELECT o.user_id, u.full_name AS name, u.public_id, o.first_opened_at, o.last_opened_at, o.open_count
       FROM document_opens o JOIN users u ON u.id = o.user_id
       WHERE o.document_id = $1 ORDER BY o.last_opened_at DESC, u.full_name`,
      [documentId],
    );
    return r.rows.map((x) => ({
      userId: x.user_id as string,
      name: x.name as string,
      publicId: x.public_id as string,
      firstOpenedAt: x.first_opened_at as Date,
      lastOpenedAt: x.last_opened_at as Date,
      openCount: x.open_count as number,
    }));
  }
}
