import type pg from 'pg';
import type { AppConfig } from '../config/env.js';
import { invalid, unauthorized } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AccessTokenSigner, PasswordHasher, RefreshTokenCodec } from './ports.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { RefreshTokenRepository } from '../infrastructure/repositories/refresh-token-repository.js';
import { randomUUID } from 'node:crypto';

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

  /** Changes the password, ends every other session (including the one that was open before), and signs this device in again. */
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<TokenPair> {
    const newHash = await this.hasher.hash(newPassword);
    return withTransaction(this.pool, async (tx) => {
      const current = await this.users.passwordHashFor(tx, userId);
      if (!current) throw unauthorized('Invalid credentials');
      if (!(await this.hasher.verify(current, currentPassword))) throw invalid('The current password is wrong', { currentPassword: 'wrong' });
      await this.users.setPasswordHash(tx, userId, newHash);
      await this.refreshTokens.revokeAllForUser(tx, userId, null);
      await this.audit.append(tx, { actorId: userId, entity: 'user', entityId: userId, action: 'change_password', before: null, after: { sessionsEnded: 'all_others' } });
      return this.issue(userId, randomUUID(), tx);
    });
  }

  async listSessions(userId: string, currentRefreshToken: string | null) {
    const currentFamily = await this.familyOf(currentRefreshToken);
    const rows = await this.refreshTokens.activeSessions(this.pool, userId);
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

  async login(email: string, password: string, clientAddress: string): Promise<TokenPair> {
    // Failures count per (email, address) pair, and every failure gets the same answer.
    const attemptKey = this.refreshCodec.digest(`${email.trim().toLowerCase()}|${clientAddress}`);
    const deny = () => unauthorized('Invalid credentials');
    if (await this.users.isLocked(this.pool, attemptKey)) throw deny();
    const record = await this.users.findAuthByEmail(this.pool, email);
    // Always run one password verification, so an unknown email is not faster than a wrong password.
    const matches = await this.hasher.verify(record?.passwordHash ?? (await this.dummyHash()), password);
    const ok = !!record && record.status === 'active' && matches;
    if (!record || !ok) {
      await this.users.registerFailure(this.pool, attemptKey, this.config.loginMaxFailures, this.config.loginLockMinutes);
      throw deny();
    }
    await this.users.clearFailures(this.pool, attemptKey);
    return this.issue(record.id, randomUUID());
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
      if (stored.revokedAt) {
        // A rotated token was presented again: treat as theft and end the whole session family.
        // Returned (not thrown) so the revocation commits.
        await this.refreshTokens.revokeFamily(tx, stored.familyId);
        return 'reuse';
      }
      if (stored.expiresAt < new Date()) return 'invalid';
      const principal = await this.users.loadPrincipal(tx, stored.userId);
      if (!principal) return 'invalid';
      await this.refreshTokens.revoke(tx, stored.id);
      return this.issue(stored.userId, stored.familyId, tx);
    });
    if (outcome === 'reuse' || outcome === 'invalid') throw unauthorized('Invalid refresh token');
    return outcome;
  }

  async logout(refreshToken: string): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const stored = await this.refreshTokens.findForUpdate(tx, this.refreshCodec.digest(refreshToken));
      if (stored) await this.refreshTokens.revokeFamily(tx, stored.familyId);
    });
  }

  private async issue(userId: string, familyId: string, db: pg.Pool | pg.PoolClient = this.pool): Promise<TokenPair> {
    const refreshToken = this.refreshCodec.generate();
    await this.refreshTokens.insert(db, {
      userId,
      familyId,
      tokenHash: this.refreshCodec.digest(refreshToken),
      ttlDays: this.config.refreshTtlDays,
    });
    return {
      accessToken: await this.tokens.signAccess(userId),
      refreshToken,
      expiresIn: this.config.jwtAccessTtlSeconds,
    };
  }
}
