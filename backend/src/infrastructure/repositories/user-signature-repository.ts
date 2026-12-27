import type { Db } from '../db/pool.js';

/** One signature on an account, with its picture. */
export interface UserSignature {
  id: string;
  userId: string;
  label: string;
  mime: string;
  bytes: Buffer;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** One signature on an account, named and sized but without its picture. */
export interface UserSignatureMeta {
  id: string;
  label: string;
  mime: string;
  sizeBytes: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const META_COLUMNS = 'id, label, mime, octet_length(image) AS size_bytes, is_active, created_at, updated_at';
const FULL_COLUMNS = 'id, user_id, label, mime, image, is_active, created_at, updated_at';

type Row = {[key: string]: unknown};

const toMeta = (row: Row): UserSignatureMeta => ({
  id: row.id as string,
  label: row.label as string,
  mime: row.mime as string,
  sizeBytes: Number(row.size_bytes),
  isActive: row.is_active as boolean,
  createdAt: row.created_at as Date,
  updatedAt: row.updated_at as Date,
});

const toFull = (row: Row): UserSignature => ({
  id: row.id as string,
  userId: row.user_id as string,
  label: row.label as string,
  mime: row.mime as string,
  bytes: row.image as Buffer,
  isActive: row.is_active as boolean,
  createdAt: row.created_at as Date,
  updatedAt: row.updated_at as Date,
});

/**
 * The signatures a manager keeps on their own account, each with a label and
 * exactly one of them active (migration 098). Every query is scoped by the
 * account that owns the rows, so one account's signature can never be read,
 * renamed, activated or removed through another account's request. An
 * approval carries the active picture, and every document signed with it
 * keeps its own copy of the image it was signed with.
 */
export class UserSignatureRepository {
  /**
   * Serialises one account's signature changes inside the caller's
   * transaction, so two concurrent requests cannot both create the first
   * signature, both activate one, or delete the active one twice and leave
   * the account with none active while signatures remain.
   */
  async lockUser(db: Db, userId: string): Promise<void> {
    await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`user_signatures:${userId}`]);
  }

  async list(db: Db, userId: string): Promise<UserSignatureMeta[]> {
    const r = await db.query(
      `SELECT ${META_COLUMNS} FROM user_signatures WHERE user_id = $1 ORDER BY is_active DESC, created_at, id`,
      [userId],
    );
    return r.rows.map(toMeta);
  }

  async count(db: Db, userId: string): Promise<number> {
    const r = await db.query('SELECT count(*)::int AS n FROM user_signatures WHERE user_id = $1', [userId]);
    return r.rows[0].n as number;
  }

  async getOwn(db: Db, userId: string, id: string): Promise<UserSignature | null> {
    const r = await db.query(`SELECT ${FULL_COLUMNS} FROM user_signatures WHERE user_id = $1 AND id = $2`, [userId, id]);
    return r.rows[0] ? toFull(r.rows[0]) : null;
  }

  /** The active signature: the one every approval carries. */
  async getActive(db: Db, userId: string): Promise<UserSignature | null> {
    const r = await db.query(`SELECT ${FULL_COLUMNS} FROM user_signatures WHERE user_id = $1 AND is_active`, [userId]);
    return r.rows[0] ? toFull(r.rows[0]) : null;
  }

  async hasActive(db: Db, userId: string): Promise<boolean> {
    const r = await db.query('SELECT 1 FROM user_signatures WHERE user_id = $1 AND is_active', [userId]);
    return r.rows.length > 0;
  }

  /** The active signature, under the name the document services have always asked for. */
  get(db: Db, userId: string): Promise<UserSignature | null> {
    return this.getActive(db, userId);
  }

  /** Whether an approval would find an active signature to carry. */
  has(db: Db, userId: string): Promise<boolean> {
    return this.hasActive(db, userId);
  }

  async create(
    db: Db,
    input: { userId: string; label: string; mime: string; bytes: Buffer; isActive: boolean },
  ): Promise<UserSignatureMeta> {
    if (input.isActive) {
      await db.query('UPDATE user_signatures SET is_active = false WHERE user_id = $1 AND is_active', [input.userId]);
    }
    const r = await db.query(
      `INSERT INTO user_signatures (user_id, label, mime, image, is_active) VALUES ($1, $2, $3, $4, $5)
       RETURNING ${META_COLUMNS}`,
      [input.userId, input.label, input.mime, input.bytes, input.isActive],
    );
    return toMeta(r.rows[0]);
  }

  /** Renames one signature, replaces its picture, or both. Null when it is not the account's. */
  async update(
    db: Db,
    userId: string,
    id: string,
    patch: { label?: string; mime?: string; bytes?: Buffer },
  ): Promise<UserSignatureMeta | null> {
    const r = await db.query(
      `UPDATE user_signatures
       SET label = COALESCE($3, label), mime = COALESCE($4, mime), image = COALESCE($5, image), updated_at = now()
       WHERE user_id = $1 AND id = $2
       RETURNING ${META_COLUMNS}`,
      [userId, id, patch.label ?? null, patch.mime ?? null, patch.bytes ?? null],
    );
    return r.rows[0] ? toMeta(r.rows[0]) : null;
  }

  /** Makes one signature the active one and every other inactive, in the caller's transaction. */
  async activate(db: Db, userId: string, id: string): Promise<UserSignatureMeta | null> {
    const own = await db.query('SELECT id FROM user_signatures WHERE user_id = $1 AND id = $2', [userId, id]);
    if (!own.rows[0]) return null;
    await db.query('UPDATE user_signatures SET is_active = false WHERE user_id = $1 AND is_active AND id <> $2', [userId, id]);
    const r = await db.query(
      `UPDATE user_signatures SET is_active = true, updated_at = now() WHERE user_id = $1 AND id = $2 RETURNING ${META_COLUMNS}`,
      [userId, id],
    );
    return r.rows[0] ? toMeta(r.rows[0]) : null;
  }

  async remove(db: Db, userId: string, id: string): Promise<UserSignatureMeta | null> {
    const r = await db.query(
      `DELETE FROM user_signatures WHERE user_id = $1 AND id = $2 RETURNING ${META_COLUMNS}`,
      [userId, id],
    );
    return r.rows[0] ? toMeta(r.rows[0]) : null;
  }

  /**
   * After the active signature is removed, the most recently touched of the
   * ones that remain becomes active, so an account holding signatures
   * always holds exactly one active signature.
   */
  async promoteNext(db: Db, userId: string): Promise<UserSignatureMeta | null> {
    const r = await db.query(
      `UPDATE user_signatures SET is_active = true, updated_at = now()
       WHERE id = (
         SELECT id FROM user_signatures WHERE user_id = $1
         ORDER BY updated_at DESC, created_at DESC, id LIMIT 1
       )
       RETURNING ${META_COLUMNS}`,
      [userId],
    );
    return r.rows[0] ? toMeta(r.rows[0]) : null;
  }
}
