import type pg from 'pg';

type Db = Pick<pg.Pool | pg.PoolClient, 'query'>;

export interface DmConversationRow {
  id: string;
  document_id: string | null;
  created_at: string;
  peer_id: string;
  peer_name: string;
  peer_roles: string[];
  document_number: string | null;
  last_body: string | null;
  last_sender_id: string | null;
  last_at: string | null;
  unread: number;
  /** Pinned and archived belong to this participant, not to the conversation. */
  pinned_at: string | null;
  archived_at: string | null;
}

export interface DmContactRow {
  id: string;
  full_name: string;
  public_id: string;
  has_avatar: boolean;
  email: string;
  roles: string[];
  site_ids: string[];
}

export interface DmMessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_name: string;
  body: string;
  created_at: string;
  /** The paper this message names, if it names one (his section 14). */
  document_id: string | null;
  document_number: string | null;
  document_summary: string | null;
  /** A photo or document sent with the message, when one was. */
  attachment_id: string | null;
  attachment_name: string | null;
  attachment_mime: string | null;
  attachment_size: number | null; sticker_id: string | null; sticker_label: string | null;
}

export class DmRepository {
  /** Existing 1:1 conversation between two users, if any. */
  async findDirect(db: Db, a: string, b: string): Promise<string | null> {
    const r = await db.query(
      `SELECT c.id FROM dm_conversations c
       WHERE (SELECT count(*) FROM dm_participants p WHERE p.conversation_id = c.id) = 2
         AND EXISTS (SELECT 1 FROM dm_participants p WHERE p.conversation_id = c.id AND p.user_id = $1)
         AND EXISTS (SELECT 1 FROM dm_participants p WHERE p.conversation_id = c.id AND p.user_id = $2)
       LIMIT 1`,
      [a, b],
    );
    return (r.rows[0]?.id as string) ?? null;
  }

  async create(db: Db, createdBy: string, documentId: string | null, memberIds: string[]): Promise<string> {
    const c = await db.query('INSERT INTO dm_conversations (document_id, created_by) VALUES ($1, $2) RETURNING id', [documentId, createdBy]);
    const id = c.rows[0].id as string;
    for (const uid of memberIds) {
      await db.query('INSERT INTO dm_participants (conversation_id, user_id) VALUES ($1, $2)', [id, uid]);
    }
    return id;
  }

  async isParticipant(db: Db, conversationId: string, userId: string): Promise<boolean> {
    const r = await db.query('SELECT 1 FROM dm_participants WHERE conversation_id = $1 AND user_id = $2', [conversationId, userId]);
    return r.rowCount === 1;
  }

  async listForUser(db: Db, userId: string, includeArchived = false): Promise<DmConversationRow[]> {
    const r = await db.query(
      `SELECT c.id, c.document_id, c.created_at, me.pinned_at, me.archived_at,
              peer.id AS peer_id, peer.full_name AS peer_name, peer.public_id AS peer_public_id, (peer.avatar IS NOT NULL) AS peer_has_avatar,
              COALESCE((SELECT array_agg(r.code) FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = peer.id), '{}') AS peer_roles,
              doc.number AS document_number,
              lm.body AS last_body, lm.sender_id AS last_sender_id, lm.created_at AS last_at,
              (SELECT count(*)::int FROM dm_messages m
                WHERE m.conversation_id = c.id AND m.sender_id <> $1
                  AND (me.last_read_at IS NULL OR m.created_at > me.last_read_at)) AS unread
       FROM dm_conversations c
       JOIN dm_participants me ON me.conversation_id = c.id AND me.user_id = $1
       JOIN dm_participants other ON other.conversation_id = c.id AND other.user_id <> $1
       JOIN users peer ON peer.id = other.user_id
       LEFT JOIN documents doc ON doc.id = c.document_id
       LEFT JOIN LATERAL (
         SELECT m.body, m.sender_id, m.created_at FROM dm_messages m
         WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1
       ) lm ON true
       WHERE ($2::bool OR me.archived_at IS NULL)
       ORDER BY (me.pinned_at IS NOT NULL) DESC, me.pinned_at DESC NULLS LAST, lm.created_at DESC NULLS LAST, c.created_at DESC`,
      [userId, includeArchived],
    );
    return r.rows as DmConversationRow[];
  }

  /** A chat file, if it belongs to this conversation. */
  async attachmentIn(db: Db, conversationId: string, attachmentId: string): Promise<{ id: string; fileName: string } | null> {
    const r = await db.query('SELECT id, file_name FROM dm_attachments WHERE id = $1 AND conversation_id = $2', [attachmentId, conversationId]);
    const row = r.rows[0];
    return row ? { id: row.id as string, fileName: row.file_name as string } : null;
  }

  /** Pinning and archiving are one participant's own view of the chat. */
  async setPinned(db: Db, conversationId: string, userId: string, pinned: boolean): Promise<void> {
    await db.query(
      'UPDATE dm_participants SET pinned_at = CASE WHEN $3 THEN now() ELSE NULL END WHERE conversation_id = $1 AND user_id = $2',
      [conversationId, userId, pinned],
    );
  }

  async setArchived(db: Db, conversationId: string, userId: string, archived: boolean): Promise<void> {
    await db.query(
      'UPDATE dm_participants SET archived_at = CASE WHEN $3 THEN now() ELSE NULL END WHERE conversation_id = $1 AND user_id = $2',
      [conversationId, userId, archived],
    );
  }

  async listMessages(db: Db, conversationId: string, limit: number): Promise<DmMessageRow[]> {
    const r = await db.query(
      `SELECT m.id, m.conversation_id, m.sender_id, u.full_name AS sender_name, m.body, m.created_at,
              m.document_id, d.number AS document_number, d.summary AS document_summary,
              m.attachment_id, a.file_name AS attachment_name, a.mime_type AS attachment_mime, a.byte_size AS attachment_size, m.sticker_id, st.label AS sticker_label
       FROM dm_messages m JOIN users u ON u.id = m.sender_id
       LEFT JOIN documents d ON d.id = m.document_id
       LEFT JOIN dm_attachments a ON a.id = m.attachment_id LEFT JOIN dm_stickers st ON st.id = m.sticker_id
       WHERE m.conversation_id = $1 ORDER BY m.created_at DESC LIMIT $2`,
      [conversationId, limit],
    );
    return (r.rows as DmMessageRow[]).reverse();
  }

  async insertMessage(
    db: Db, conversationId: string, senderId: string, body: string,
    documentId: string | null = null, attachmentId: string | null = null, stickerId: string | null = null,
  ): Promise<DmMessageRow> {
    const r = await db.query(
      `INSERT INTO dm_messages (conversation_id, sender_id, body, document_id, attachment_id, sticker_id) VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, conversation_id, sender_id, body, created_at, document_id, attachment_id, sticker_id`,
      [conversationId, senderId, body, documentId, attachmentId, stickerId],
    );
    const row = r.rows[0] as DmMessageRow & { sender_name?: string };
    const u = await db.query('SELECT full_name FROM users WHERE id = $1', [senderId]);
    row.sender_name = u.rows[0]?.full_name as string;
    return row;
  }

  async markRead(db: Db, conversationId: string, userId: string): Promise<void> {
    await db.query('UPDATE dm_participants SET last_read_at = now() WHERE conversation_id = $1 AND user_id = $2', [conversationId, userId]);
  }

  async otherParticipants(db: Db, conversationId: string, senderId: string): Promise<string[]> {
    const r = await db.query('SELECT user_id FROM dm_participants WHERE conversation_id = $1 AND user_id <> $2', [conversationId, senderId]);
    return r.rows.map((x) => x.user_id as string);
  }

  /** Shared site ids between two users. */
  /** Active users this user may see in the new-conversation directory. When
      includeAll is false, only users sharing at least one site are listed. */
  async listContacts(db: Db, userId: string, includeAll: boolean): Promise<DmContactRow[]> {
    const r = await db.query(
      `SELECT u.id, u.full_name, u.public_id, (u.avatar IS NOT NULL) AS has_avatar, u.email,
              COALESCE((SELECT array_agg(r.code) FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id), '{}') AS roles,
              COALESCE((SELECT array_agg(us.site_id) FROM user_sites us WHERE us.user_id = u.id), '{}') AS site_ids
       FROM users u
       WHERE u.status = 'active' AND u.id <> $1
         AND ($2::bool OR EXISTS (
           SELECT 1 FROM user_sites s1 JOIN user_sites s2 ON s2.site_id = s1.site_id
           WHERE s1.user_id = $1 AND s2.user_id = u.id))
       ORDER BY u.full_name`,
      [userId, includeAll],
    );
    return r.rows as DmContactRow[];
  }

  async sharedSites(db: Db, a: string, b: string): Promise<string[]> {
    const r = await db.query(
      `SELECT s1.site_id FROM user_sites s1 JOIN user_sites s2 ON s2.site_id = s1.site_id WHERE s1.user_id = $1 AND s2.user_id = $2`,
      [a, b],
    );
    return r.rows.map((x) => x.site_id as string);
  }

  async unreadTotal(db: Db, userId: string): Promise<number> {
    const r = await db.query(
      `SELECT count(*)::int AS n FROM dm_messages m
       JOIN dm_participants me ON me.conversation_id = m.conversation_id AND me.user_id = $1
       WHERE m.sender_id <> $1 AND (me.last_read_at IS NULL OR m.created_at > me.last_read_at)`,
      [userId],
    );
    return r.rows[0]?.n ?? 0;
  }
}
