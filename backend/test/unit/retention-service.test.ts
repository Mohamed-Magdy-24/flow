import { describe, expect, it } from 'vitest';
import { RetentionService } from '../../src/application/retention-service.js';
import type { RefreshTokenRepository } from '../../src/infrastructure/repositories/refresh-token-repository.js';
import type { UserRepository } from '../../src/infrastructure/repositories/user-repository.js';
import type { AccessRevocationRepository } from '../../src/infrastructure/repositories/access-revocation-repository.js';

function queue(values: number[]) {
  const calls: number[] = [];
  const fn = async (_db: unknown, _window: number, limit: number) => {
    calls.push(limit);
    return values.shift() ?? 0;
  };
  return { fn, calls };
}

const policy = { refreshDays: 30, loginAttemptHours: 24, batchSize: 2 };
const noRevocations = { purgeExpired: async () => 0 } as unknown as AccessRevocationRepository;
const noTotp = { purgeExpiredChallenges: async () => 0 } as never;
const noIdempotency = { purgeExpired: async () => 0 } as never;

describe('RetentionService', () => {
  it('deletes in batches until a short batch shows nothing is left', async () => {
    const tokens = queue([2, 2, 1]);
    const attempts = queue([0]);
    const svc = new RetentionService({} as never, { purgeOld: tokens.fn } as unknown as RefreshTokenRepository, { purgeStaleLoginAttempts: attempts.fn } as unknown as UserRepository, noRevocations, noTotp, noIdempotency, policy);
    const result = await svc.purgeOnce();
    expect(result).toEqual({ refreshTokens: 5, loginAttempts: 0, revokedAccessTokens: 0, totpChallenges: 0, idempotencyKeys: 0 });
    expect(tokens.calls).toEqual([2, 2, 2]);
    expect(attempts.calls).toEqual([2]);
  });

  it('reports nothing to do when no rows are old enough', async () => {
    const tokens = queue([0]);
    const attempts = queue([0]);
    const svc = new RetentionService({} as never, { purgeOld: tokens.fn } as unknown as RefreshTokenRepository, { purgeStaleLoginAttempts: attempts.fn } as unknown as UserRepository, noRevocations, noTotp, noIdempotency, policy);
    expect(await svc.purgeOnce()).toEqual({ refreshTokens: 0, loginAttempts: 0, revokedAccessTokens: 0, totpChallenges: 0, idempotencyKeys: 0 });
  });
});
