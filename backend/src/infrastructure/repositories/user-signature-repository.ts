import type { Db } from '../db/pool.js';

export interface SignatureProfile {
  mime: string;
  bytes: Buffer;
  setAt: Date;
}

/**
 * The signature a manager sets once on their own account. One row per account, so the mark is
 * theirs alone; an approval they give carries this picture until they replace it, and every
 * document signed with it keeps its own copy of the image it was signed with.
 */
export class UserSignatureRepository {
  async set(db: Db, userId: string, mime: string, bytes: Buffer): Promise<void> {
    await db.query(
      `INSERT INTO user_signatures (user_id, mime, image) VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET mime = $2, image = $3, set_at = now()`,
      [userId, mime, bytes],
    );
  }

  async get(db: Db, userId: string): Promise<SignatureProfile | null> {
    const r = await db.query('SELECT mime, image, set_at FROM user_signatures WHERE user_id = $1', [userId]);
    const row = r.rows[0];
    return row ? { mime: row.mime as string, bytes: row.image as Buffer, setAt: row.set_at as Date } : null;
  }

  async has(db: Db, userId: string): Promise<boolean> {
    const r = await db.query('SELECT 1 FROM user_signatures WHERE user_id = $1', [userId]);
    return r.rows.length > 0;
  }

  async remove(db: Db, userId: string): Promise<boolean> {
    const r = await db.query('DELETE FROM user_signatures WHERE user_id = $1', [userId]);
    return (r.rowCount ?? 0) > 0;
  }
}
