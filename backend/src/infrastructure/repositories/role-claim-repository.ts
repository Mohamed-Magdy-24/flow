import { createHash } from 'node:crypto';
import type { Db } from '../db/pool.js';
import { GLOBAL_CLAIMED_ROLES, roleTakenError, type ClaimScope } from '../../domain/role-claims.js';

/**
 * Claim storage. Every role grant that involves a critical role goes through claim() in the
 * same transaction as the grant, so the unique indexes decide races.
 */
export class RoleClaimRepository {
  /** Claims a critical role for a user. Throws 409 when the scope is already claimed. */
  async claim(db: Db, input: { roleCode: string; userId: string; scope: ClaimScope }): Promise<void> {
    try {
      await db.query('INSERT INTO role_claims (role_code, user_id, site_id, department_id) VALUES ($1, $2, $3, $4)', [
        input.roleCode,
        input.userId,
        input.scope.siteId ?? null,
        input.scope.departmentId ?? null,
      ]);
    } catch (err) {
      if ((err as { code?: string }).code === '23505') throw roleTakenError();
      throw err;
    }
  }

  /** Frees claims. Used when a role is removed from an account and when an account is deleted. */
  async release(db: Db, userId: string, roleCodes?: readonly string[]): Promise<void> {
    if (roleCodes && roleCodes.length === 0) return;
    if (roleCodes) {
      await db.query('DELETE FROM role_claims WHERE user_id = $1 AND role_code = ANY($2::text[])', [userId, [...roleCodes]]);
    } else {
      await db.query('DELETE FROM role_claims WHERE user_id = $1', [userId]);
    }
  }

  /** Roles the sign-up form may offer: critical roles with at least one free scope, plus the ones already taken. */
  async availability(db: Db): Promise<{ takenGlobal: string[]; takenSiteIds: string[]; takenDepartmentIds: string[] }> {
    const r = await db.query('SELECT role_code, site_id, department_id FROM role_claims');
    const takenGlobal: string[] = [];
    const takenSiteIds: string[] = [];
    const takenDepartmentIds: string[] = [];
    for (const row of r.rows as { role_code: string; site_id: string | null; department_id: string | null }[]) {
      if ((GLOBAL_CLAIMED_ROLES as readonly string[]).includes(row.role_code)) takenGlobal.push(row.role_code);
      else if (row.site_id) takenSiteIds.push(row.site_id);
      else if (row.department_id) takenDepartmentIds.push(row.department_id);
    }
    return { takenGlobal, takenSiteIds, takenDepartmentIds };
  }

  async isClaimed(db: Db, roleCode: string): Promise<boolean> {
    const r = await db.query('SELECT 1 FROM role_claims WHERE role_code = $1 LIMIT 1', [roleCode]);
    return r.rows.length > 0;
  }
}

const SETUP_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SETUP_CODE_LENGTH = 10;

/** One-time setup code for the first Administrator account. Only the SHA-256 hash is stored. */
export class SetupCodeRepository {
  hash(code: string): string {
    return createHash('sha256').update(code.trim().toUpperCase()).digest('hex');
  }

  newCode(randomInt: (max: number) => number): string {
    let out = '';
    for (let i = 0; i < SETUP_CODE_LENGTH; i++) out += SETUP_CODE_ALPHABET[randomInt(SETUP_CODE_ALPHABET.length)];
    return out;
  }

  /** The code is rotated on every boot while the Administrator role is unclaimed, so the latest
      api logs always hold a working code; older codes die with each rotation. Once consumed
      (Administrator registered) no code is ever issued again. Only the hash is stored. */
  async ensure(db: Db, randomInt: (max: number) => number): Promise<{ generated: string | null; pending: boolean }> {
    const existing = await db.query('SELECT consumed_at FROM setup_code WHERE id = true');
    if (existing.rows.length > 0 && existing.rows[0].consumed_at !== null) return { generated: null, pending: false };
    const code = this.newCode(randomInt);
    await db.query('INSERT INTO setup_code (id, code_hash) VALUES (true, $1) ON CONFLICT (id) DO UPDATE SET code_hash = $1, consumed_at = NULL', [this.hash(code)]);
    return { generated: code, pending: true };
  }

  /** Checks a candidate code; consumes it only through consume(). */
  async matches(db: Db, code: string): Promise<boolean> {
    const r = await db.query('SELECT 1 FROM setup_code WHERE id = true AND consumed_at IS NULL AND code_hash = $1', [this.hash(code)]);
    return r.rows.length > 0;
  }

  async consume(db: Db): Promise<void> {
    await db.query('UPDATE setup_code SET consumed_at = now() WHERE id = true AND consumed_at IS NULL');
  }
}
