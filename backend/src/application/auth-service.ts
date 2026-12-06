import { TOP_APPROVER_SQL } from '../domain/roles.js';
import type pg from 'pg';
import type { AppConfig } from '../config/env.js';
import { forbidden, invalid, unauthorized } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AccessTokenSigner, PasswordHasher, RefreshTokenCodec } from './ports.js';
import type { Principal } from '../domain/authorization.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { RefreshTokenRepository } from '../infrastructure/repositories/refresh-token-repository.js';
import { randomBytes, randomUUID } from 'node:crypto';
import { can } from '../domain/capabilities.js';
import { assertUserInScope } from './user-scope.js';
import { passwordProblems } from '../domain/password-policy.js';
import { MS_PER_DAY, MS_PER_SECOND } from '../shared/constants.js';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export class AuthService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly config: AppConfig,
    private readonly tokens: AccessTokenSigner,
    private readonly users: UserRepository,
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly audit: AuditRepository,
    private readonly hasher: PasswordHasher,
    private readonly refreshCodec: RefreshTokenCodec,
  ) {}

  /**
   * Changes the password, ends every other session (including the one that was open before), and signs this device in again.
   * The current password must be right, and the new one must pass the password policy and differ from the current one.
   */
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<TokenPair> {
    return withTransaction(this.pool, async (tx) => {
      const current = await this.users.passwordHashFor(tx, userId);
      if (!current) throw unauthorized('Invalid credentials');
      if (!(await this.hasher.verify(current, currentPassword))) throw invalid('The current password is wrong', { currentPassword: 'wrong' });
      if (await this.hasher.verify(current, newPassword)) throw invalid('The new password must be different from the current one', { newPassword: 'same_as_current' });
      const ctx = await this.users.policyContext(tx, userId);
      const problems = passwordProblems(newPassword, ctx ?? {});
      if (problems.length) throw invalid('The new password is not strong enough', { newPassword: problems[0] ?? 'weak' });
      const newHash = await this.hasher.hash(newPassword);
      await this.users.setPasswordHash(tx, userId, newHash, false);
      await this.refreshTokens.revokeAllForUser(tx, userId, null);
      await this.audit.append(tx, { actorId: userId, entity: 'user', entityId: userId, action: 'change_password', before: null, after: { sessionsEnded: 'all_others' } });
      return this.issue(userId, randomUUID(), tx);
    });
  }

  /** Admin resets someone's password: a one-time temporary password is returned to the admin, and every session ends. */
  async adminResetPassword(p: Principal, userId: string): Promise<{ temporaryPassword: string }> {
    if (!can(p, 'users.resetPassword')) throw forbidden('Resetting passwords is not allowed for this account');
    if (userId === p.id) throw forbidden('Use the change-password flow for your own account');
    await assertUserInScope(this.pool, p, userId);
    const top = await this.pool.query(`SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.code IN (${TOP_APPROVER_SQL})`, [userId]);
    if (top.rows.length) throw forbidden('Top approver passwords cannot be reset here');
    const temp = randomBytes(9).toString('base64url');
    const hash = await this.hasher.hash(temp);
    await withTransaction(this.pool, async (tx) => {
      await this.users.setPasswordHash(tx, userId, hash, true);
      await this.refreshTokens.revokeAllForUser(tx, userId, null);
      await this.audit.append(tx, { actorId: p.id, entity: 'user', entityId: userId, action: 'admin_reset_password', before: null, after: { sessionsEnded: 'all' } });
    });
    return { temporaryPassword: temp };
  }

  /** Admin ends every signed-in session of an account. */
  async adminEndSessions(p: Principal, userId: string): Promise<void> {
    if (!can(p, 'security.sessions')) throw forbidden('Ending sessions is not allowed for this account');
    await assertUserInScope(this.pool, p, userId);
    await withTransaction(this.pool, async (tx) => {
      await this.refreshTokens.revokeAllForUser(tx, userId, null);
      await this.audit.append(tx, { actorId: p.id, entity: 'user', entityId: userId, action: 'admin_end_sessions', before: null, after: null });
    });
  }

  async listSessions(userId: string, currentRefreshToken: string | null) {
    const currentFamily = await this.familyOf(currentRefreshToken);
    const rows = await this.refreshTokens.activeSessions(this.pool, userId, this.config.sessionListLimit);
    return rows.map((r) => ({ id: r.familyId, startedAt: r.startedAt, lastActiveAt: r.lastActiveAt, current: r.familyId === currentFamily }));
  }

  async endSession(userId: string, familyId: string): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const n = await this.refreshTokens.revokeUserFamily(tx, userId, familyId);
      if (n > 0) await this.audit.append(tx, { actorId: userId, entity: 'session', entityId: familyId, action: 'end_session', before: null, after: null });
    });
  }

  async endOtherSessions(userId: string, currentRefreshToken: string | null): Promise<void> {
    const currentFamily = await this.familyOf(currentRefreshToken);
    await withTransaction(this.pool, async (tx) => {
      await this.refreshTokens.revokeAllForUser(tx, userId, currentFamily);
      await this.audit.append(tx, { actorId: userId, entity: 'user', entityId: userId, action: 'end_other_sessions', before: null, after: null });
    });
  }

  private async familyOf(token: string | null): Promise<string | null> {
    if (!token) return null;
    const stored = await this.refreshTokens.findForUpdate(this.pool, this.refreshCodec.digest(token));
    return stored?.familyId ?? null;
  }

  /**
   * Signs in by email and password. Three counters run side by side: one per (email, address) pair (the normal lock),
   * one per account (a higher backstop that applies across addresses), and one per address. Any locked counter gives the same answer as a wrong password. One password
   * check always runs, locked or not, so the response time does not reveal an unknown email or a lock.
   */
  async login(email: string, password: string, clientAddress: string): Promise<TokenPair> {
    const normalized = email.trim().toLowerCase();
    const scopes = this.loginScopes(normalized, clientAddress);
    const locked = await this.users.lockedAttemptKeys(this.pool, scopes.map((s) => s.key));
    const record = await this.users.findAuthByEmail(this.pool, email);
    const matches = await this.hasher.verify(record?.passwordHash ?? (await this.dummyHash()), password);
    const anyLocked = scopes.some((s) => locked.has(s.key));
    if (!record || record.status !== 'active' || !matches || anyLocked) {
      // A counter that is already locked is not counted again, so its lock is not extended by the attempts made during it.
      for (const s of scopes) {
        if (!locked.has(s.key)) await this.users.registerFailure(this.pool, s.key, s.max, this.config.loginLockMinutes);
      }
      throw unauthorized('Invalid credentials');
    }
    for (const s of scopes) {
      if (s.clearOnSuccess) await this.users.clearFailures(this.pool, s.key);
    }
    return this.issue(record.id, randomUUID());
  }

  private loginScopes(email: string, address: string): Array<{ key: string; max: number; clearOnSuccess: boolean }> {
    const digest = (scope: string) => this.refreshCodec.digest(scope);
    return [
      { key: digest(`pair|${email}|${address}`), max: this.config.loginMaxFailures, clearOnSuccess: true },
      { key: digest(`account|${email}`), max: this.config.loginAccountMaxFailures, clearOnSuccess: true },
      { key: digest(`address|${address}`), max: this.config.loginIpMaxFailures, clearOnSuccess: false },
    ];
  }

  /** Spends the same time a real verification costs. Used when no account answers to the email. */
  async burnPasswordCheck(password: string): Promise<void> {
    await this.hasher.verify(await this.dummyHash(), password);
  }

  private dummyHashPromise: Promise<string> | null = null;

  private dummyHash(): Promise<string> {
    this.dummyHashPromise ??= this.hasher.hash(randomUUID());
    return this.dummyHashPromise;
  }

  async refresh(refreshToken: string): Promise<TokenPair> {
    const outcome = await withTransaction(this.pool, async (tx): Promise<TokenPair | 'reuse' | 'invalid'> => {
      const stored = await this.refreshTokens.findForUpdate(tx, this.refreshCodec.digest(refreshToken));
      if (!stored) return 'invalid';
      if (stored.revokedAt && !(await this.inReuseGrace(tx, stored.revokedAt, stored.familyId))) {
        // A rotated token was presented again after the grace window: treat as theft and end the whole session family.
        // Returned (not thrown) so the revocation commits.
        await this.refreshTokens.revokeFamily(tx, stored.familyId);
        return 'reuse';
      }
      if (stored.expiresAt < new Date()) return 'invalid';
      // A session has an absolute end, counted from its sign-in, so rotation alone never keeps it alive forever.
      const started = await this.refreshTokens.familyStartedAt(tx, stored.familyId);
      if (!started || started.getTime() < Date.now() - this.config.refreshAbsoluteTtlDays * MS_PER_DAY) {
        await this.refreshTokens.revokeFamily(tx, stored.familyId);
        return 'invalid';
      }
      const principal = await this.users.loadPrincipal(tx, stored.userId);
      if (!principal) return 'invalid';
      await this.refreshTokens.revoke(tx, stored.id);
      return this.issue(stored.userId, stored.familyId, tx);
    });
    if (outcome === 'reuse' || outcome === 'invalid') throw unauthorized('Invalid refresh token');
    return outcome;
  }

  /**
   * A token rotated a moment ago may be presented again by another tab or app that refreshed at the same time. That is
   * allowed inside the grace window, but only while the sign-in still has a live token: a logout or a reuse ends the family.
   */
  private async inReuseGrace(tx: pg.PoolClient, revokedAt: Date, familyId: string): Promise<boolean> {
    const graceMs = this.config.refreshReuseGraceSeconds * MS_PER_SECOND;
    if (graceMs <= 0 || Date.now() - revokedAt.getTime() > graceMs) return false;
    return this.refreshTokens.familyHasLiveToken(tx, familyId);
  }

  async logout(refreshToken: string): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const stored = await this.refreshTokens.findForUpdate(tx, this.refreshCodec.digest(refreshToken));
      if (stored) await this.refreshTokens.revokeFamily(tx, stored.familyId);
    });
  }

  private async issue(userId: string, familyId: string, db: pg.Pool | pg.PoolClient = this.pool): Promise<TokenPair> {
    const refreshToken = this.refreshCodec.generate();
    const access = await this.tokens.signAccess(userId);
    // The row keeps the access token's id and expiry, so ending the family also cuts this access token.
    await this.refreshTokens.insert(db, {
      userId,
      familyId,
      tokenHash: this.refreshCodec.digest(refreshToken),
      ttlDays: this.config.refreshTtlDays,
      accessJti: access.jti,
      accessExpiresAt: access.expiresAt,
    });
    return {
      accessToken: access.token,
      refreshToken,
      expiresIn: this.config.jwtAccessTtlSeconds,
    };
  }
}
