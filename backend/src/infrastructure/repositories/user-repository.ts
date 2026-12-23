import type { Db } from '../db/pool.js';
import type { Principal } from '../../domain/authorization.js';
import { isLive } from '../../domain/rules/rule.js';
import { RuleRepository } from './rule-repository.js';
import type { RoleCode } from '../../domain/roles.js';

/** Reading rules needs no state, so one instance serves every principal read. */
const RULES = new RuleRepository();


export interface AuthRecord {
  id: string;
  passwordHash: string;
  status: string;
  failedLogins: number;
  lockedUntil: Date | null;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  publicId: string;
  hasAvatar: boolean;
  jobTitle: string | null;
  phone: string | null;
  locale: 'en' | 'ar';
  /** The look the account picked; the web app applies it to every page. */
  theme: 'light' | 'dark' | 'reference';
  accent: 'steel' | 'cobalt' | 'clay';
  /** When this account finished the first-run onboarding; null until it has. */
  onboardingCompletedAt: string | null;
  /** Role guides this account still owes a look at, and the ones it has acknowledged. */
  pendingGuideRoles: string[];
  guideSeenRoles: string[];
  departmentId: string | null;
  typeCodes: string[];
  roles: RoleCode[];
  sites: { id: string; code: string; nameEn: string; nameAr: string; isDefault: boolean }[];
}

export class UserRepository {
  async policyContext(db: Db, userId: string): Promise<{ email: string; fullName: string } | null> {
    const r = await db.query<{ email: string; full_name: string }>('SELECT email, full_name FROM users WHERE id = $1', [userId]);
    return r.rows[0] ? { email: r.rows[0].email, fullName: r.rows[0].full_name } : null;
  }

  async passwordHashFor(db: Db, userId: string): Promise<string | null> {
    const r = await db.query<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = $1', [userId]);
    return r.rows[0]?.password_hash ?? null;
  }

  /** Stores a new hash. mustChange is true after an administrator's reset (a temporary password) and false after the account picks its own. */
  async setPasswordHash(db: Db, userId: string, hash: string, mustChange: boolean): Promise<void> {
    await db.query('UPDATE users SET password_hash = $2, must_change_password = $3, updated_at = now() WHERE id = $1', [userId, hash, mustChange]);
  }

  async findAuthByEmail(db: Db, email: string): Promise<AuthRecord | null> {
    const r = await db.query(
      'SELECT id, password_hash, status, failed_logins, locked_until FROM users WHERE lower(email) = lower($1)',
      [email],
    );
    const row = r.rows[0];
    return row
      ? { id: row.id, passwordHash: row.password_hash, status: row.status, failedLogins: row.failed_logins, lockedUntil: row.locked_until }
      : null;
  }

  /** Returns the attempt keys that are locked right now. */
  async lockedAttemptKeys(db: Db, attemptKeys: string[]): Promise<Set<string>> {
    const r = await db.query('SELECT attempt_key FROM login_attempts WHERE attempt_key = ANY($1::text[]) AND locked_until > now()', [attemptKeys]);
    return new Set<string>(r.rows.map((row) => row.attempt_key as string));
  }

  /**
   * Counts one failure. A key whose last failure is older than the lock window starts over, and a lock that
   * has run out is cleared, so a lock always lasts lockMinutes and never sticks.
   */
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

  /** Deletes up to `limit` attempt rows that are idle for `hours` and not locked any more. Returns the count. */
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

  /** Name and Flow ID together: what a signature mark carries so the paper says whose mark it is. */
  async identity(db: Db, userId: string): Promise<{ fullName: string; publicId: string } | null> {
    const r = await db.query('SELECT full_name, public_id FROM users WHERE id = $1', [userId]);
    const row = r.rows[0];
    return row ? { fullName: row.full_name as string, publicId: row.public_id as string } : null;
  }

  async loadPrincipal(db: Db, userId: string): Promise<Principal | null> {
    return (await this.loadPrincipalRow(db, userId, null)).principal;
  }

  /**
   * The principal for one presented access token, with the token's revocation state read in the
   * same query. Authentication runs this on every request, so the revocation check must not cost
   * a second sequential round trip; a revoked token also skips the rules read entirely.
   */
  async loadAuthenticatedPrincipal(
    db: Db,
    userId: string,
    jti: string,
    now: Date,
  ): Promise<{ principal: Principal | null; tokenRevoked: boolean }> {
    return this.loadPrincipalRow(db, userId, { jti, now });
  }

  private async loadPrincipalRow(
    db: Db,
    userId: string,
    token: { jti: string; now: Date } | null,
  ): Promise<{ principal: Principal | null; tokenRevoked: boolean }> {
    const r = await db.query(
      `SELECT u.id, u.department_id, u.status, u.must_change_password,
         COALESCE((SELECT array_agg(r.code) FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id AND r.active), '{}') AS roles,
         EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id AND r.active AND r.all_sites) AS flag_all_sites,
         EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id AND r.active AND r.site_wide_view) AS flag_site_wide_view,
         EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id AND r.active AND r.top_approver) AS flag_top_approver,
         COALESCE((SELECT array_agg(us.site_id) FROM user_sites us WHERE us.user_id = u.id), '{}') AS site_ids,
         COALESCE((SELECT array_agg(d.id) FROM departments d WHERE d.manager_user_id = u.id), '{}') AS managed,
         ($2::text IS NOT NULL AND EXISTS (SELECT 1 FROM revoked_access_tokens WHERE jti = $2 AND expires_at > $3)) AS token_revoked
       FROM users u WHERE u.id = $1`,
      [userId, token?.jti ?? null, token?.now ?? null],
    );
    const row = r.rows[0];
    if (!row) return { principal: null, tokenRevoked: false };
    if (row.token_revoked === true) return { principal: null, tokenRevoked: true };
    if (row.status !== 'active') return { principal: null, tokenRevoked: false };
    // Every rule that is about this account, in one read. The rules are the only input to a
    // permission decision; a rule that has expired is left out here and never decides anything.
    const rules = await RULES.loadFor(db, { id: row.id, roles: row.roles, siteIds: row.site_ids, departmentId: row.department_id });
    const at = new Date().toISOString();
    return { tokenRevoked: false, principal: {
      id: row.id,
      roles: row.roles,
      roleFlags: { allSites: row.flag_all_sites === true, siteWideView: row.flag_site_wide_view === true, topApprover: row.flag_top_approver === true },
      siteIds: row.site_ids,
      departmentId: row.department_id,
      managedDepartmentIds: row.managed,
      rules: rules.filter((r) => isLive(r, at)),
      mustChangePassword: row.must_change_password === true,
    } };
  }

  async loadProfile(db: Db, userId: string): Promise<UserProfile | null> {
    const u = await db.query('SELECT id, email, full_name, locale, theme, accent, onboarding_completed_at, pending_guide_roles, guide_seen_roles, public_id, job_title, phone, department_id, avatar IS NOT NULL AS has_avatar FROM users WHERE id = $1', [userId]);
    const row = u.rows[0];
    if (!row) return null;
    const roles = await db.query(
      'SELECT r.code FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.active ORDER BY r.code',
      [userId],
    );
    const sites = await db.query(
      `SELECT s.id, s.code, s.name_en, s.name_ar, us.is_default
       FROM sites s
       JOIN user_sites us ON us.site_id = s.id AND us.user_id = $1
       WHERE s.active ORDER BY s.code`,
      [userId],
    );
    const grants = await db.query('SELECT t.code FROM user_type_grants g JOIN document_types t ON t.id = g.doc_type_id WHERE g.user_id = $1 ORDER BY t.code', [userId]);
    return {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      theme: row.theme,
      accent: row.accent,
      onboardingCompletedAt: row.onboarding_completed_at ? new Date(row.onboarding_completed_at).toISOString() : null,
      pendingGuideRoles: row.pending_guide_roles ?? [],
      guideSeenRoles: row.guide_seen_roles ?? [],
      publicId: row.public_id,
      hasAvatar: row.has_avatar,
      jobTitle: row.job_title,
      phone: row.phone,
      locale: row.locale,
      departmentId: row.department_id,
      typeCodes: grants.rows.map((g) => g.code),
      roles: roles.rows.map((x) => x.code),
      sites: sites.rows.map((s) => ({ id: s.id, code: s.code, nameEn: s.name_en, nameAr: s.name_ar, isDefault: s.is_default })),
    };
  }

  async updateLocale(db: Db, userId: string, locale: 'en' | 'ar'): Promise<void> {
    await db.query('UPDATE users SET locale = $2, updated_at = now() WHERE id = $1', [userId, locale]);
  }

  /** Holders of a top-approver role (catalogue flag), wherever they sit. */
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
}
