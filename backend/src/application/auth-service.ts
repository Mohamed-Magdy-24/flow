import type pg from 'pg';
import type { AppConfig } from '../config/env.js';
import { unauthorized } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { verifyPassword } from '../infrastructure/security/password.js';
import { TokenService, hashToken, newRefreshToken } from '../infrastructure/security/tokens.js';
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
    private readonly tokens: TokenService,
    private readonly users: UserRepository,
    private readonly refreshTokens: RefreshTokenRepository,
  ) {}

  async login(email: string, password: string, clientAddress: string): Promise<TokenPair> {
    // Failures count per (email, address) pair, and every failure gets the same answer.
    const attemptKey = hashToken(`${email.trim().toLowerCase()}|${clientAddress}`);
    const deny = () => unauthorized('Invalid credentials');
    if (await this.users.isLocked(this.pool, attemptKey)) throw deny();
    const record = await this.users.findAuthByEmail(this.pool, email);
    const ok = record && record.status === 'active' ? await verifyPassword(record.passwordHash, password) : false;
    if (!record || !ok) {
      await this.users.registerFailure(this.pool, attemptKey, this.config.loginMaxFailures, this.config.loginLockMinutes);
      throw deny();
    }
    await this.users.clearFailures(this.pool, attemptKey);
    return this.issue(record.id, randomUUID());
  }

  async refresh(refreshToken: string): Promise<TokenPair> {
    const outcome = await withTransaction(this.pool, async (tx): Promise<TokenPair | 'reuse' | 'invalid'> => {
      const stored = await this.refreshTokens.findForUpdate(tx, hashToken(refreshToken));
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
      const stored = await this.refreshTokens.findForUpdate(tx, hashToken(refreshToken));
      if (stored) await this.refreshTokens.revokeFamily(tx, stored.familyId);
    });
  }

  private async issue(userId: string, familyId: string, db: pg.Pool | pg.PoolClient = this.pool): Promise<TokenPair> {
    const refreshToken = newRefreshToken();
    await this.refreshTokens.insert(db, {
      userId,
      familyId,
      tokenHash: hashToken(refreshToken),
      ttlDays: this.config.refreshTtlDays,
    });
    return {
      accessToken: await this.tokens.signAccess(userId),
      refreshToken,
      expiresIn: this.config.jwtAccessTtlSeconds,
    };
  }
}
