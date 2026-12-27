import type { Db } from '../db/pool.js';
import { REALTIME_CHANNEL } from '../../shared/constants.js';
import { deniedSiteIds, resolveScopeSiteIds, siteScope, type Principal } from '../../domain/authorization.js';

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
 * cfo and gm are global, everyone else needs a user_sites row for the document's site — and a
 * live factory-scoped deny on reaching that factory (or a hard deny) closes it again, whoever
 * the deny is about, as long as it is about this recipient. `userRef` and `docRef` are SQL
 * column or parameter references.
 */
export const canSeeDocumentSql = (userRef: string, docRef: string): string => `(
  (EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ${userRef} AND r.top_approver AND r.active)
   OR EXISTS (SELECT 1 FROM user_sites us JOIN documents d ON d.site_id = us.site_id WHERE us.user_id = ${userRef} AND d.id = ${docRef}))
  AND NOT EXISTS (SELECT 1 FROM access_rules ar JOIN documents d ON d.id = ${docRef}
                   WHERE ar.effect = 'deny'
                     AND ar.action IN ('factory.access', 'visibility.otherFactories', '*')
                     AND (ar.expires_at IS NULL OR ar.expires_at > now())
                     AND ((ar.resource_kind = 'factory' AND ar.resource_site_id = d.site_id)
                          OR (ar.hard_deny AND ar.resource_kind IN ('global', 'ownFactories')))
                     AND (ar.subject_kind = 'everyone'
                          OR (ar.subject_kind = 'person' AND ar.subject_user_id = ${userRef})
                          OR (ar.subject_kind = 'role' AND EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                                                                    WHERE ur.user_id = ${userRef} AND r.code = ar.subject_role_code))
                          OR (ar.subject_kind = 'factory' AND EXISTS (SELECT 1 FROM user_sites us
                                                                       WHERE us.user_id = ${userRef} AND us.site_id = ar.subject_site_id))
                          OR (ar.subject_kind = 'department' AND EXISTS (SELECT 1 FROM users u
                                                                          WHERE u.id = ${userRef} AND u.department_id = ar.subject_department_id)))))`;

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
    // Follow (#40): people following a paper are told when it moves, in the same transaction,
    // unless this very fan-out already told them. The payload carries the update kind and the
    // paper's public labels only — never an amount a follower may be masked from.
    const FOLLOW_EVENTS = new Set(['awaiting_action', 'approved', 'at_purchasing', 'returned',
      'paid', 'purchased', 'cancelled', 'document_reassigned', 'paper_transferred']);
    const updates = items.filter((n) => n.documentId && FOLLOW_EVENTS.has(n.event));
    if (updates.length > 0) {
      const told = new Set(items.map((n) => n.userId));
      const seen = new Set<string>();
      const followerItems: typeof items = [];
      for (const update of updates) {
        const key = `${update.documentId}:${update.event}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const followers = await db.query<{ user_id: string }>(
          'SELECT user_id FROM document_followers WHERE document_id = $1', [update.documentId]);
        for (const follower of followers.rows) {
          if (told.has(follower.user_id)) continue;
          told.add(follower.user_id);
          followerItems.push({
            userId: follower.user_id, documentId: update.documentId, event: 'followed_paper_update',
            payload: {
              update: update.event,
              ...(typeof update.payload.typeCode === 'string' ? { typeCode: update.payload.typeCode } : {}),
              ...(typeof update.payload.number === 'string' ? { number: update.payload.number } : {}),
              ...(typeof update.payload.summary === 'string' ? { summary: update.payload.summary } : {}),
            },
          });
        }
      }
      if (followerItems.length > 0) await this.insertMany(db, followerItems);
    }
    return r.rows.map((row) => ({ id: row.id, userId: row.user_id }));
  }

  async list(db: Db, p: Principal, limit: number, offset: number): Promise<{ rows: NotificationRow[]; total: number; unread: number }> {
    // Rows about a document in a factory the account can no longer reach (access
    // removed, or a deny that closes it) are hidden, not only future ones. The
    // typed site scope decides, resolved to concrete ids for allExcept; the
    // creator still sees notifications about their own papers.
    const resolved = await resolveScopeSiteIds(db, siteScope(p));
    const r = await db.query(
      `WITH visible AS MATERIALIZED (
         SELECT n.id, n.document_id, n.event, n.payload, n.read_at, n.created_at
           FROM notifications n
          WHERE n.user_id = $1
            AND (n.document_id IS NULL OR $4::bool
                 OR EXISTS (SELECT 1 FROM documents d WHERE d.id = n.document_id
                             AND (d.creator_id = $1
                                  OR (d.site_id = ANY($5::uuid[]) AND NOT (d.site_id = ANY($6::uuid[]))))))
       ),
       page AS (SELECT * FROM visible ORDER BY created_at DESC LIMIT $2 OFFSET $3)
       SELECT p.id, p.document_id, p.event, p.payload, p.read_at, p.created_at,
              (SELECT count(*)::int FROM visible) AS total,
              (SELECT count(*)::int FROM visible WHERE read_at IS NULL) AS unread
         FROM (SELECT 1 AS one) dummy LEFT JOIN page p ON true
        ORDER BY p.created_at DESC`,
      [p.id, limit, offset, resolved === null, resolved ?? [], deniedSiteIds(p)],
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
