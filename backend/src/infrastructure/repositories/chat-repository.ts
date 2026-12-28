import type pg from 'pg';

export interface ChatMessageRow {
  id: string;
  documentId: string;
  authorId: string;
  authorName: string;
  authorPublicId: string;
  authorHasAvatar: boolean;
  body: string;
  attachmentId: string | null;
  attachmentName: string | null;
  editedAt: string | null;
  hiddenAt: string | null;
  createdAt: string;
  /** People the message names (#38), in name order. */
  mentions: { id: string; name: string }[];
}

const SELECT = `
  SELECT m.id, m.document_id AS "documentId", m.author_id AS "authorId", u.full_name AS "authorName", u.public_id AS "authorPublicId", (u.avatar IS NOT NULL) AS "authorHasAvatar",
         m.body, m.attachment_id AS "attachmentId", a.file_name AS "attachmentName",
         m.edited_at AS "editedAt", m.hidden_at AS "hiddenAt", m.created_at AS "createdAt",
         coalesce((SELECT jsonb_agg(jsonb_build_object('id', mu.id, 'name', mu.full_name) ORDER BY mu.full_name)
                     FROM chat_message_mentions cm JOIN users mu ON mu.id = cm.user_id
                    WHERE cm.message_id = m.id), '[]'::jsonb) AS mentions
  FROM chat_messages m
  JOIN users u ON u.id = m.author_id
  LEFT JOIN attachments a ON a.id = m.attachment_id`;

export class ChatRepository {
  async listByDocument(db: pg.Pool | pg.PoolClient, documentId: string, includeHidden: boolean): Promise<ChatMessageRow[]> {
    const r = await db.query(
      `${SELECT} WHERE m.document_id = $1 ${includeHidden ? '' : 'AND m.hidden_at IS NULL'} ORDER BY m.created_at, m.id`,
      [documentId],
    );
    return r.rows;
  }

  async insert(
    db: pg.Pool | pg.PoolClient,
    row: { documentId: string; authorId: string; body: string; attachmentId: string | null },
  ): Promise<ChatMessageRow> {
    const r = await db.query(
      `INSERT INTO chat_messages (document_id, author_id, body, attachment_id) VALUES ($1, $2, $3, $4)
       RETURNING id, created_at AS "createdAt"`,
      [row.documentId, row.authorId, row.body, row.attachmentId],
    );
    const found = await this.find(db, r.rows[0].id);
    if (!found) throw new Error('Inserted message missing');
    return found;
  }

  async find(db: pg.Pool | pg.PoolClient, id: string): Promise<ChatMessageRow | null> {
    const r = await db.query(`${SELECT} WHERE m.id = $1`, [id]);
    return r.rows[0] ?? null;
  }

  async addMentions(db: pg.Pool | pg.PoolClient, messageId: string, userIds: string[]): Promise<void> {
    if (userIds.length === 0) return;
    await db.query(
      'INSERT INTO chat_message_mentions (message_id, user_id) SELECT $1, unnest($2::uuid[]) ON CONFLICT DO NOTHING',
      [messageId, userIds],
    );
  }

  async edit(db: pg.Pool | pg.PoolClient, id: string, body: string): Promise<void> {
    await db.query('UPDATE chat_messages SET body = $2, edited_at = now() WHERE id = $1', [id, body]);
  }

  async hide(db: pg.Pool | pg.PoolClient, id: string, hiddenBy: string): Promise<void> {
    await db.query('UPDATE chat_messages SET hidden_at = now(), hidden_by = $2 WHERE id = $1 AND hidden_at IS NULL', [id, hiddenBy]);
  }
}
