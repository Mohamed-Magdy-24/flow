import type pg from 'pg';
import type { RefreshTokenRepository } from '../infrastructure/repositories/refresh-token-repository.js';
import type { AccessRevocationRepository } from '../infrastructure/repositories/access-revocation-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { TotpRepository } from '../infrastructure/repositories/totp-repository.js';
import type { IdempotencyRepository } from '../infrastructure/repositories/idempotency-repository.js';

export type RetentionPolicy = {
  /** Expired or revoked refresh tokens are deleted this many days after they stopped being usable. */
  refreshDays: number;
  /** Login attempt rows idle for this many hours (and not locked) are deleted. */
  loginAttemptHours: number;
  /** Rows deleted per statement, so a large purge never holds locks for long. */
  batchSize: number;
};

export type PurgeResult = { refreshTokens: number; loginAttempts: number; revokedAccessTokens: number; totpChallenges: number; idempotencyKeys: number };

/** Removes rows that can no longer be used so the auth tables do not grow without limit. Safe to repeat. */
export class RetentionService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly users: UserRepository,
    private readonly accessRevocations: AccessRevocationRepository,
    private readonly totp: TotpRepository,
    private readonly idempotency: IdempotencyRepository,
    private readonly policy: RetentionPolicy,
  ) {}

  async purgeOnce(): Promise<PurgeResult> {
    const { batchSize } = this.policy;
    let refreshTokens = 0;
    let loginAttempts = 0;
    let revokedAccessTokens = 0;
    let totpChallenges = 0;
    let idempotencyKeys = 0;
    for (;;) {
      const n = await this.accessRevocations.purgeExpired(this.pool, batchSize, new Date());
      revokedAccessTokens += n;
      if (n < batchSize) break;
    }
    for (;;) {
      const n = await this.refreshTokens.purgeOld(this.pool, this.policy.refreshDays, batchSize);
      refreshTokens += n;
      if (n < batchSize) break;
    }
    for (;;) {
      const n = await this.users.purgeStaleLoginAttempts(this.pool, this.policy.loginAttemptHours, batchSize);
      loginAttempts += n;
      if (n < batchSize) break;
    }
    for (;;) {
      const n = await this.totp.purgeExpiredChallenges(this.pool, batchSize);
      totpChallenges += n;
      if (n < batchSize) break;
    }
    // Expired idempotency claims carry a stored copy of the created paper;
    // past the replay window they are deleted, not kept.
    for (;;) {
      const n = await this.idempotency.purgeExpired(this.pool, batchSize);
      idempotencyKeys += n;
      if (n < batchSize) break;
    }
    return { refreshTokens, loginAttempts, revokedAccessTokens, totpChallenges, idempotencyKeys };
  }
}
