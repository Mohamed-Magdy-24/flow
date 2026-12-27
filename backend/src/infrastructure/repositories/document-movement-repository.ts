import type { Db } from '../db/pool.js';
import type { OpenMovement } from '../../domain/movement.js';

export interface MovementRow {
  id: string;
  fromSiteId: string | null;
  fromSiteCode: string | null;
  toSiteId: string;
  toSiteCode: string;
  sentBy: string;
  sentByName: string;
  sentAt: Date;
  receivedBy: string | null;
  receivedByName: string | null;
  receivedAt: Date | null;
  note: string | null;
}

const SELECT = `SELECT m.id, m.from_site_id, fs.code AS from_site_code, m.to_site_id, ts.code AS to_site_code,
       m.sent_by, su.full_name AS sent_by_name, m.sent_at,
       m.received_by, ru.full_name AS received_by_name, m.received_at, m.note
  FROM document_movements m
  LEFT JOIN sites fs ON fs.id = m.from_site_id
  JOIN sites ts ON ts.id = m.to_site_id
  JOIN users su ON su.id = m.sent_by
  LEFT JOIN users ru ON ru.id = m.received_by`;

/** Where a paper is now, and the factory that raised it: two different facts. */
export interface PaperPlace {
  creationSiteId: string;
  currentSiteId: string;
  currentSiteCode: string;
}

const map = (r: {[key: string]: unknown}): MovementRow => ({
  id: r.id as string,
  fromSiteId: (r.from_site_id as string | null) ?? null,
  fromSiteCode: (r.from_site_code as string | null) ?? null,
  toSiteId: r.to_site_id as string,
  toSiteCode: r.to_site_code as string,
  sentBy: r.sent_by as string,
  sentByName: r.sent_by_name as string,
  sentAt: r.sent_at as Date,
  receivedBy: (r.received_by as string | null) ?? null,
  receivedByName: (r.received_by_name as string | null) ?? null,
  receivedAt: (r.received_at as Date | null) ?? null,
  note: (r.note as string | null) ?? null,
});

/** The movements of one document's paper original, oldest first. */
export class DocumentMovementRepository {
  async list(db: Db, documentId: string): Promise<MovementRow[]> {
    const r = await db.query(`${SELECT} WHERE m.document_id = $1 ORDER BY m.sent_at, m.id`, [documentId]);
    return r.rows.map(map);
  }

  /** The factory that raised the paper and the factory its paper original is in now. */
  async place(db: Db, documentId: string): Promise<PaperPlace | null> {
    const r = await db.query(
      `SELECT d.site_id AS creation_site_id, d.paper_site_id AS current_site_id, s.code AS current_site_code
         FROM documents d JOIN sites s ON s.id = d.paper_site_id
        WHERE d.id = $1`,
      [documentId],
    );
    const row = r.rows[0];
    return row
      ? { creationSiteId: row.creation_site_id as string, currentSiteId: row.current_site_id as string, currentSiteCode: row.current_site_code as string }
      : null;
  }

  async open(db: Db, documentId: string): Promise<OpenMovement | null> {
    const r = await db.query('SELECT id, to_site_id FROM document_movements WHERE document_id = $1 AND received_at IS NULL', [documentId]);
    const row = r.rows[0];
    return row ? { id: row.id, toSiteId: row.to_site_id } : null;
  }

  /**
   * Opens a movement and moves the tracked paper location with it in one statement, so the paper is
   * never in one factory according to its movements and another according to its own row.
   */
  async record(db: Db, p: { documentId: string; fromSiteId: string | null; toSiteId: string; sentBy: string; note: string | null }): Promise<string> {
    const r = await db.query(
      `WITH sent AS (
         INSERT INTO document_movements (document_id, from_site_id, to_site_id, sent_by, note)
         VALUES ($1, $2, $3, $4, $5) RETURNING id, document_id, to_site_id
       )
       UPDATE documents d SET paper_site_id = sent.to_site_id FROM sent WHERE d.id = sent.document_id
       RETURNING sent.id`,
      [p.documentId, p.fromSiteId, p.toSiteId, p.sentBy, p.note],
    );
    return r.rows[0].id as string;
  }

  /**
   * Closes the open movement, and confirms the tracked location the send already set. Returns null
   * when someone else closed it first.
   */
  async receive(db: Db, p: { documentId: string; movementId: string; receivedBy: string }): Promise<MovementRow | null> {
    const r = await db.query(
      `WITH signed AS (
         UPDATE document_movements SET received_by = $3, received_at = now()
         WHERE id = $1 AND document_id = $2 AND received_at IS NULL
         RETURNING id, document_id, to_site_id
       )
       UPDATE documents d SET paper_site_id = signed.to_site_id FROM signed WHERE d.id = signed.document_id`,
      [p.movementId, p.documentId, p.receivedBy],
    );
    if ((r.rowCount ?? 0) === 0) return null;
    const row = await db.query(`${SELECT} WHERE m.id = $1`, [p.movementId]);
    return row.rows[0] ? map(row.rows[0]) : null;
  }
}
