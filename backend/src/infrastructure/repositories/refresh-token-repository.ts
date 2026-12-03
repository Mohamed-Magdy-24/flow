import type { Db } from '../db/pool.js';

export interface StoredRefresh {
  id: string;
  userId: string;
  familyId: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export class RefreshTokenRepository {
  async insert(db: Db, p: { userId: string; familyId: string; tokenHash: string; ttlDays: number }): Promise<void> {
    await db.query(
      `INSERT INTO refresh_tokens (user_id, family_id, token_hash, expires_at)
       VALUES ($1, $2, $3, now() + make_interval(days => $4))`,
      [p.userId, p.familyId, p.tokenHash, p.ttlDays],
    );
  }

  async findForUpdate(db: Db, tokenHash: string): Promise<StoredRefresh | null> {
    const r = await db.query(
      'SELECT id, user_id, family_id, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = $1 FOR UPDATE',
      [tokenHash],
    );
    const row = r.rows[0];
    return row
      ? { id: row.id, userId: row.user_id, familyId: row.family_id, expiresAt: row.expires_at, revokedAt: row.revoked_at }
      : null;
  }

  async revoke(db: Db, id: string): Promise<void> {
    await db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL', [id]);
  }

  async revokeFamily(db: Db, familyId: string): Promise<void> {
    await db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL', [familyId]);
  }
}
