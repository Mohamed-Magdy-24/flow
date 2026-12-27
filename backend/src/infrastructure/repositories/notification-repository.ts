import type { Db } from '../db/pool.js';
import { REALTIME_CHANNEL } from '../../shared/constants.js';

export interface NotificationRow {
  id: string;
  documentId: string | null;
  event: string;
  payload: {[key: string]: unknown};
  readAt: Date | null;
  createdAt: Date;
}

/**
 * A user may see a document-scoped notification only while they can see the document's factory:
 * cfo and gm are global, everyone else needs a user_sites row for the document's site.
 * `userRef` and `docRef` are SQL column or parameter references.
 */
export const canSeeDocumentSql = (userRef: string, docRef: string): string => `(
  EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ${userRef} AND r.top_approver AND r.active)
  OR EXISTS (SELECT 1 FROM user_sites us JOIN documents d ON d.site_id = us.site_id WHERE us.user_id = ${userRef} AND d.id = ${docRef}))`;

/** Ids per pg_notify message: 100 uuids stay far under the 8000-byte payload limit. */
export const NOTIFY_IDS_PER_CHUNK = 100;

export function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export class NotificationRepository {
  /**
   * Stores notifications only for recipients who may see the document they point at, so a chat message,
   * approval or reminder never lands in (or pings) an account outside that factory. Returns the users who got a row.
   */
  async insertMany(
    db: Db,
    items: { userId: string; documentId: string | null; event: string; payload: {[key: string]: unknown} }[],
  ): Promise<{ id: string; userId: string }[]> {
    if (items.length === 0) return [];
    // One statement for the whole fan-out: the rows travel as parallel arrays and unnest into the insert.
    // Every stored notification also queues one push delivery per registered device of its
    // recipient, in this same transaction — so the outside-app push can neither fire for a
    // change that rolled back nor be lost for one that committed. Muted or out-of-scope
    // recipients get neither row, exactly as before.
    const r = await db.query<{ id: string; user_id: string }>(
      `WITH inserted AS (
         INSERT INTO notifications (user_id, document_id, event, payload)
         SELECT n.user_id, n.document_id, n.event, n.payload::jsonb
           FROM unnest($1::uuid[], $2::uuid[], $3::text[], $4::text[]) AS n(user_id, document_id, event, payload)
          WHERE NOT EXISTS (SELECT 1 FROM notification_mutes m WHERE m.user_id = n.user_id AND m.event = n.event)
            AND (n.document_id IS NULL OR ${canSeeDocumentSql('n.user_id', 'n.document_id')})
         RETURNING id, user_id
       ),
       queued AS (
         INSERT INTO push_deliveries (notification_id, subscription_id, channel)
         SELECT i.id, s.id, s.channel
           FROM inserted i JOIN push_subscriptions s ON s.user_id = i.user_id
         ON CONFLICT (notification_id, subscription_id) DO NOTHING
         RETURNING id
       )
       SELECT id, user_id FROM inserted`,
      [
        items.map((n) => n.userId),
        items.map((n) => n.documentId),
        items.map((n) => n.event),
        items.map((n) => JSON.stringify(n.payload)),
      ],
    );
    const notified = new Set<string>(r.rows.map((row) => row.user_id));
    if (notified.size > 0) {
      // Delivered on COMMIT, so clients are only pinged for notifications that truly landed.
      // NOTIFY payloads cap at 8000 bytes; beyond that the write itself would fail, so the
      // recipients go out in fixed-size chunks (about 100 ids fit comfortably).
      const ids = [...notified];
      for (const chunk of chunks(ids, NOTIFY_IDS_PER_CHUNK)) {
        await db.query(`SELECT pg_notify($1, $2)`, [REALTIME_CHANNEL, JSON.stringify({ userIds: chunk })]);
      }
    }
    return r.rows.map((row) => ({ id: row.id, userId: row.user_id }));
  }

  async list(db: Db, userId: string, limit: number, offset: number): Promise<{ rows: NotificationRow[]; total: number; unread: number }> {
    // Rows about a document the user can no longer see (access removed later) are hidden, not only future ones.
    // The user's scope (global approver, or the factories they belong to) is read once, not re-derived
    // by two EXISTS subqueries for every notification row; page, total and unread come from that one
    // visible set in a single query. The dummy row keeps total/unread present on an empty page.
    const r = await db.query(
      `WITH scope AS (
         SELECT EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                         WHERE ur.user_id = $1 AND r.top_approver AND r.active) AS global,
                COALESCE((SELECT array_agg(us.site_id) FROM user_sites us WHERE us.user_id = $1), '{}'::uuid[]) AS site_ids
       ),
       visible AS MATERIALIZED (
         SELECT n.id, n.document_id, n.event, n.payload, n.read_at, n.created_at
           FROM notifications n CROSS JOIN scope
          WHERE n.user_id = $1
            AND (n.document_id IS NULL OR scope.global
                 OR EXISTS (SELECT 1 FROM documents d WHERE d.id = n.document_id AND d.site_id = ANY(scope.site_ids)))
       ),
       page AS (SELECT * FROM visible ORDER BY created_at DESC LIMIT $2 OFFSET $3)
       SELECT p.id, p.document_id, p.event, p.payload, p.read_at, p.created_at,
              (SELECT count(*)::int FROM visible) AS total,
              (SELECT count(*)::int FROM visible WHERE read_at IS NULL) AS unread
         FROM (SELECT 1 AS one) dummy LEFT JOIN page p ON true
        ORDER BY p.created_at DESC`,
      [userId, limit, offset],
    );
    return {
      total: r.rows[0]?.total ?? 0,
      unread: r.rows[0]?.unread ?? 0,
      rows: r.rows
        .filter((x) => x.id !== null)
        .map((x) => ({ id: x.id, documentId: x.document_id, event: x.event, payload: x.payload, readAt: x.read_at, createdAt: x.created_at })),
    };
  }

  async markRead(db: Db, userId: string, id: string): Promise<boolean> {
    const r = await db.query('UPDATE notifications SET read_at = now() WHERE id = $1 AND user_id = $2 AND read_at IS NULL', [id, userId]);
    return (r.rowCount ?? 0) > 0;
  }

  async markAllRead(db: Db, userId: string): Promise<void> {
    await db.query('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL', [userId]);
  }

  async listMutes(db: Db, userId: string): Promise<string[]> {
    const r = await db.query<{ event: string }>('SELECT event FROM notification_mutes WHERE user_id = $1 ORDER BY event', [userId]);
    return r.rows.map((x) => x.event);
  }

  async setMute(db: Db, userId: string, event: string, muted: boolean): Promise<void> {
    if (muted) {
      await db.query('INSERT INTO notification_mutes (user_id, event) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, event]);
    } else {
      await db.query('DELETE FROM notification_mutes WHERE user_id = $1 AND event = $2', [userId, event]);
    }
  }
}
