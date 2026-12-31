import { __UserRepository_loadProfile as __delegate_UserRepository_loadProfile } from './user-profile-reads.js';
import type { Db } from '../../db/pool.js';
import type { Principal } from '../../../domain/authorization.js';
import { isLive } from '../../../domain/rules/rule.js';
import { RULES } from './user-profile-reads.js';
import type { AuthRecord, UserProfile } from './user-profile-reads.js';
import { AccountStatus } from '../../../domain/account-status.js';

export class UserRepository {
async policyContext(db: Db, userId: string): Promise<{ email: string; fullName: string } | null> {
    const r = await db.query<{ email: string; full_name: string }>('SELECT email, full_name FROM users WHERE id = $1', [userId]);
    return r.rows[0] ? { email: r.rows[0].email, fullName: r.rows[0].full_name } : null;
  }
async singleSessionEnabled(db: Db, userId: string): Promise<boolean> {
    const r = await db.query<{ single_session: boolean }>('SELECT single_session FROM users WHERE id = $1', [userId]);
    return r.rows[0]?.single_session ?? false;
  }
async setSingleSession(db: Db, userId: string, enabled: boolean): Promise<void> {
    await db.query('UPDATE users SET single_session = $2 WHERE id = $1', [userId, enabled]);
  }
async passwordHashFor(db: Db, userId: string): Promise<string | null> {
    // Secret column (migration 119): flow_app cannot SELECT password_hash;
    // the definer accessor returns it only for the account itself or system.
    const r = await db.query<{ hash: string | null }>('SELECT flow_password_hash_for($1) AS hash', [userId]);
    return r.rows[0]?.hash ?? null;
  }
async setPasswordHash(db: Db, userId: string, hash: string, mustChange: boolean): Promise<void> {
    await db.query('UPDATE users SET password_hash = $2, must_change_password = $3, updated_at = now() WHERE id = $1', [userId, hash, mustChange]);
  }
async findAuthByEmail(db: Db, email: string): Promise<AuthRecord | null> {
    const r = await db.query(
      'SELECT id, password_hash, status, failed_logins, locked_until FROM flow_auth_by_email($1)',
      [email],
    );
    const row = r.rows[0];
    return row
      ? { id: row.id, passwordHash: row.password_hash, status: row.status, failedLogins: row.failed_logins, lockedUntil: row.locked_until }
      : null;
  }
async lockedAttemptKeys(db: Db, attemptKeys: string[]): Promise<Set<string>> {
    const r = await db.query('SELECT attempt_key FROM login_attempts WHERE attempt_key = ANY($1::text[]) AND locked_until > now()', [attemptKeys]);
    return new Set<string>(r.rows.map((row) => row.attempt_key as string));
  }
async registerFailure(db: Db, attemptKey: string, maxFailures: number, lockMinutes: number): Promise<void> {
    const stale = `login_attempts.updated_at < now() - make_interval(mins => $3)`;
    await db.query(
      `INSERT INTO login_attempts (attempt_key, failures, locked_until)
       VALUES ($1, 1, CASE WHEN 1 >= $2 THEN now() + make_interval(mins => $3) END)
       ON CONFLICT (attempt_key) DO UPDATE SET
         failures = CASE
           WHEN ${stale} THEN 1
           WHEN login_attempts.failures + 1 >= $2 THEN 0
           ELSE login_attempts.failures + 1 END,
         locked_until = CASE
           WHEN ${stale} THEN CASE WHEN 1 >= $2 THEN now() + make_interval(mins => $3) END
           WHEN login_attempts.failures + 1 >= $2 THEN now() + make_interval(mins => $3)
           ELSE login_attempts.locked_until END,
         updated_at = now()`,
      [attemptKey, maxFailures, lockMinutes],
    );
  }
async purgeStaleLoginAttempts(db: Db, hours: number, limit: number): Promise<number> {
    const r = await db.query(
      `DELETE FROM login_attempts WHERE attempt_key IN (
         SELECT attempt_key FROM login_attempts
          WHERE updated_at < now() - make_interval(hours => $1)
            AND (locked_until IS NULL OR locked_until < now())
          LIMIT $2)`,
      [hours, limit],
    );
    return r.rowCount ?? 0;
  }
async clearFailures(db: Db, attemptKey: string): Promise<void> {
    await db.query('DELETE FROM login_attempts WHERE attempt_key = $1', [attemptKey]);
  }
async fullName(db: Db, userId: string): Promise<string | null> {
    const r = await db.query(`SELECT full_name FROM users WHERE id = $1`, [userId]);
    return r.rows[0]?.full_name ?? null;
  }
async identity(db: Db, userId: string): Promise<{ fullName: string; publicId: string } | null> {
    const r = await db.query('SELECT full_name, public_id FROM users WHERE id = $1', [userId]);
    const row = r.rows[0];
    return row ? { fullName: row.full_name as string, publicId: row.public_id as string } : null;
  }
async loadPrincipal(db: Db, userId: string): Promise<Principal | null> {
    return (await this.loadPrincipalRow(db, userId, null)).principal;
  }
async loadAuthenticatedPrincipal(
    db: Db,
    userId: string,
    jti: string,
    now: Date,
  ): Promise<{ principal: Principal | null; tokenRevoked: boolean }> {
    return this.loadPrincipalRow(db, userId, { jti, now });
  }
async updateLocale(db: Db, userId: string, locale: 'en' | 'ar'): Promise<void> {
    await db.query('UPDATE users SET locale = $2, updated_at = now() WHERE id = $1', [userId, locale]);
  }
async listTopApprovers(db: Db): Promise<string[]> {
    const r = await db.query(
      `SELECT DISTINCT u.id FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       JOIN roles r ON r.id = ur.role_id AND r.top_approver AND r.active
       WHERE u.status = 'active'`,
    );
    return r.rows.map((x) => x.id);
  }
async listByRoleAtSite(db: Db, roleCode: string, siteId: string): Promise<string[]> {
    const r = await db.query(
      `SELECT DISTINCT u.id FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       JOIN roles r ON r.id = ur.role_id AND r.code = $1
       WHERE u.status = 'active'
         AND (r.top_approver AND r.active OR EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = $2))`,
      [roleCode, siteId],
    );
    return r.rows.map((x) => x.id);
  }

  loadPrincipalRow(db: Db, userId: string, token: { jti: string; now: Date } | null): Promise<{ principal: Principal | null; tokenRevoked: boolean }> { return __UserRepository_loadPrincipalRow.call(this, db, userId, token); }
  loadProfile(db: Db, userId: string): Promise<UserProfile | null> { return __delegate_UserRepository_loadProfile.call(this, db, userId); }
}


export const __UserRepository_loadPrincipalRow: UserRepository['loadPrincipalRow'] = async function(this: UserRepository, db: Db, userId: string, token: { jti: string; now: Date } | null) {
    const r = await db.query(
      `SELECT u.id, u.department_id, u.status, u.must_change_password,
         COALESCE((SELECT array_agg(r.code) FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id AND r.active), '{}') AS roles,
         EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id AND r.active AND r.all_sites) AS flag_all_sites,
         EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id AND r.active AND r.site_wide_view) AS flag_site_wide_view,
         EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id AND r.active AND r.top_approver) AS flag_top_approver,
         EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id AND r.active AND r.skips_approval) AS flag_skips_approval,
         COALESCE((SELECT array_agg(us.site_id) FROM user_sites us WHERE us.user_id = u.id), '{}') AS site_ids,
         COALESCE((SELECT array_agg(d.id) FROM departments d WHERE d.manager_user_id = u.id), '{}') AS managed,
         ($2::text IS NOT NULL AND EXISTS (SELECT 1 FROM revoked_access_tokens WHERE jti = $2 AND expires_at > $3)) AS token_revoked
       FROM users u WHERE u.id = $1`,
      [userId, token?.jti ?? null, token?.now ?? null],
    );
    const row = r.rows[0];
    if (!row) return { principal: null, tokenRevoked: false };
    if (row.token_revoked === true) return { principal: null, tokenRevoked: true };
    if (row.status !== AccountStatus.Active) return { principal: null, tokenRevoked: false };
    // Every rule that is about this account, in one read. The rules are the only input to a
    // permission decision; a rule that has expired is left out here and never decides anything.
    const rules = await RULES.loadFor(db, { id: row.id, roles: row.roles, siteIds: row.site_ids, departmentId: row.department_id });
    const at = new Date().toISOString();
    return { tokenRevoked: false, principal: {
      id: row.id,
      roles: row.roles,
      roleFlags: {
        allSites: row.flag_all_sites === true,
        siteWideView: row.flag_site_wide_view === true,
        topApprover: row.flag_top_approver === true,
        skipsApproval: row.flag_skips_approval === true,
      },
      siteIds: row.site_ids,
      departmentId: row.department_id,
      managedDepartmentIds: row.managed,
      rules: rules.filter((r) => isLive(r, at)),
      mustChangePassword: row.must_change_password === true,
    } };
  };
