import type { Db } from '../db/pool.js';

export interface NotificationRow {
  id: string;
  documentId: string | null;
  event: string;
  payload: Record<string, unknown>;
  readAt: Date | null;
  createdAt: Date;
}

export class NotificationRepository {
  async insertMany(
    db: Db,
    items: { userId: string; documentId: string | null; event: string; payload: Record<string, unknown> }[],
  ): Promise<void> {
    for (const n of items) {
      await db.query(
        `INSERT INTO notifications (user_id, document_id, event, payload)
         SELECT $1, $2, $3, $4
         WHERE NOT EXISTS (SELECT 1 FROM notification_mutes WHERE user_id = $1 AND event = $3)`,
        [n.userId, n.documentId, n.event, JSON.stringify(n.payload)],
      );
    }
    const userIds = [...new Set(items.map((n) => n.userId))];
    if (userIds.length > 0) {
      // Delivered on COMMIT, so clients are only pinged for notifications that truly landed.
      await db.query(`SELECT pg_notify('flow_realtime', $1)`, [JSON.stringify({ userIds })]);
    }
  }

  async list(db: Db, userId: string, limit: number, offset: number): Promise<{ rows: NotificationRow[]; total: number; unread: number }> {
    const r = await db.query(
      `SELECT id, document_id, event, payload, read_at, created_at,
              count(*) OVER ()::int AS total,
              (SELECT count(*)::int FROM notifications WHERE user_id = $1 AND read_at IS NULL) AS unread
       FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [userId, limit, offset],
    );
    const unread = r.rows[0]?.unread ?? (await db.query('SELECT count(*)::int AS n FROM notifications WHERE user_id=$1 AND read_at IS NULL', [userId])).rows[0].n;
    return {
      total: r.rows[0]?.total ?? 0,
      unread,
      rows: r.rows.map((x) => ({ id: x.id, documentId: x.document_id, event: x.event, payload: x.payload, readAt: x.read_at, createdAt: x.created_at })),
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
