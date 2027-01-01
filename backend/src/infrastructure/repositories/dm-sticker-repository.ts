import type pg from 'pg';

type Db = Pick<pg.Pool | pg.PoolClient, 'query'>;

export interface DmStickerRow {
  id: string;
  owner_id: string;
  label: string;
  file_name: string;
  mime_type: string;
  byte_size: number;
  created_at: string;
}

/** A sticker with what the store needs to hand its bytes back. */
export interface DmStickerFile extends DmStickerRow {
  storage_key: string;
  sha256: string;
}

/**
 * The stickers one person keeps (his section 14). They belong to the person, not to a conversation, so
 * the same sticker can be sent into any chat; taking it out of the set hides it without breaking the
 * messages that already carry it.
 */
export class DmStickerRepository {
  async insert(db: Db, s: {
    ownerId: string; fileName: string; mimeType: string; byteSize: number; storageKey: string; sha256: string;
  }): Promise<DmStickerRow> {
    const r = await db.query(
      `INSERT INTO dm_stickers (owner_id, file_name, mime_type, byte_size, storage_key, sha256)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, owner_id, label, file_name, mime_type, byte_size, created_at`,
      [s.ownerId, s.fileName, s.mimeType, s.byteSize, s.storageKey, s.sha256],
    );
    return r.rows[0] as DmStickerRow;
  }

  async listOwn(db: Db, ownerId: string): Promise<DmStickerRow[]> {
    const r = await db.query(
      `SELECT id, owner_id, label, file_name, mime_type, byte_size, created_at FROM dm_stickers
       WHERE owner_id = $1 AND removed_at IS NULL ORDER BY created_at DESC`,
      [ownerId],
    );
    return r.rows as DmStickerRow[];
  }

  /** A sticker still in this person's set, which is the only kind they may send. */
  async owned(db: Db, id: string, ownerId: string): Promise<DmStickerRow | null> {
    const r = await db.query(
      `SELECT id, owner_id, label, file_name, mime_type, byte_size, created_at FROM dm_stickers
       WHERE id = $1 AND owner_id = $2 AND removed_at IS NULL`,
      [id, ownerId],
    );
    return (r.rows[0] as DmStickerRow) ?? null;
  }

  /** Out of the set, without deleting the row: messages already carrying it keep working. */
  async removeOwn(db: Db, id: string, ownerId: string): Promise<boolean> {
    const r = await db.query(
      'UPDATE dm_stickers SET removed_at = now() WHERE id = $1 AND owner_id = $2 AND removed_at IS NULL',
      [id, ownerId],
    );
    return (r.rowCount ?? 0) > 0;
  }

  async find(db: Db, id: string): Promise<DmStickerFile | null> {
    const r = await db.query(
      `SELECT id, owner_id, label, file_name, mime_type, byte_size, created_at, storage_key, sha256
       FROM dm_stickers WHERE id = $1`,
      [id],
    );
    return (r.rows[0] as DmStickerFile) ?? null;
  }

  /** The owner, or someone in a conversation where a message carries it. */
  async visibleTo(db: Db, id: string, userId: string): Promise<boolean> {
    const r = await db.query(
      `SELECT 1 FROM dm_stickers s WHERE s.id = $1 AND (s.owner_id = $2 OR EXISTS (
         SELECT 1 FROM dm_messages m JOIN dm_participants p ON p.conversation_id = m.conversation_id
         WHERE m.sticker_id = s.id AND p.user_id = $2))`,
      [id, userId],
    );
    return r.rowCount !== null && r.rowCount > 0;
  }
}
