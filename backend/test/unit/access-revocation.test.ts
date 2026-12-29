import Fastify from 'fastify';
import { SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { AuthService } from '../../src/application/auth-service.js';
import { RetentionService } from '../../src/application/retention-service.js';
import { AccessRevocationRepository } from '../../src/infrastructure/repositories/access-revocation-repository.js';
import { RefreshTokenRepository } from '../../src/infrastructure/repositories/refresh-token-repository.js';
import { TokenService } from '../../src/infrastructure/security/tokens.js';
import { authenticate } from '../../src/interfaces/http/auth-hooks.js';
import { registerErrorHandler } from '../../src/interfaces/http/error-handler.js';
import type { Services } from '../../src/interfaces/http/context.js';
import type { Principal } from '../../src/domain/authorization.js';

const SECRET = 'k'.repeat(32);
const USER = '11111111-1111-4111-8111-111111111111';
const principal = { id: USER, roles: [], siteIds: [], departmentId: null, managedDepartmentIds: [], rules: [], mustChangePassword: false } as unknown as Principal;

/** A revocation list in memory; `isRevoked` honours the entry's own expiry the same way the table does. */
function revocationList(entries: Record<string, Date> = {}) {
  return {
    entries,
    isRevoked: async (_db: unknown, jti: string, now: Date) => (entries[jti] ? entries[jti].getTime() > now.getTime() : false),
  };
}

async function appWith(tokens: TokenService, revocations: ReturnType<typeof revocationList>) {
  const services = {
    pool: {} as never,
    tokens,
    accessRevocations: revocations,
    users: {
      loadAuthenticatedPrincipal: async (_db: unknown, _userId: string, jti: string, now: Date) =>
        (await revocations.isRevoked(null, jti, now)) ? { principal: null, tokenRevoked: true } : { principal, tokenRevoked: false },
    },
  } as unknown as Services;
  const app = Fastify();
  registerErrorHandler(app);
  app.get('/guarded', { preHandler: authenticate(services) }, async () => ({ ok: true }));
  await app.ready();
  return app;
}

describe('access token revocation at the request gate', () => {
  it('refuses a revoked access token with the usual invalid-token error', async () => {
    const tokens = new TokenService(SECRET, 900);
    const { token, jti } = await tokens.signAccess(USER);
    const app = await appWith(tokens, revocationList({ [jti]: new Date(Date.now() + 600_000) }));
    const res = await app.inject({ method: 'GET', url: '/guarded', headers: { authorization: `Bearer ${token}` } });
    expect(res.statusCode).toBe(401);
    expect(res.json().error?.message ?? res.json().message).toBe('Invalid or expired token');
    await app.close();
  });

  it('lets an access token that was not revoked through', async () => {
    const tokens = new TokenService(SECRET, 900);
    const { token } = await tokens.signAccess(USER);
    const app = await appWith(tokens, revocationList({ 'some-other-jti': new Date(Date.now() + 600_000) }));
    const res = await app.inject({ method: 'GET', url: '/guarded', headers: { authorization: `Bearer ${token}` } });
    expect(res.statusCode).toBe(200);
    await app.close();
  });

  it('refuses an access token that carries no token id, since it cannot be checked', async () => {
    const tokens = new TokenService(SECRET, 900);
    const now = Math.floor(Date.now() / 1000);
    const legacy = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(USER)
      .setIssuer('flow-api')
      .setAudience('flow-web')
      .setIssuedAt(now)
      .setExpirationTime(now + 900)
      .sign(new TextEncoder().encode(SECRET));
    await expect(tokens.verifyAccess(legacy)).rejects.toThrow();
    const app = await appWith(tokens, revocationList());
    const res = await app.inject({ method: 'GET', url: '/guarded', headers: { authorization: `Bearer ${legacy}` } });
    expect(res.statusCode).toBe(401);
    await app.close();
  });

  it('takes the access token lifetime from configuration', async () => {
    const before = Date.now();
    const { expiresAt, jti } = await new TokenService(SECRET, 120).signAccess(USER);
    expect(expiresAt.getTime() - before).toBeGreaterThanOrEqual(120_000 - 1000);
    expect(expiresAt.getTime() - before).toBeLessThanOrEqual(120_000 + 1000);
    expect(jti).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('revocation entries expire with their token', () => {
  it('counts an entry only until the token expiry it was recorded with', async () => {
    const repo = new AccessRevocationRepository();
    const expires = new Date('2026-12-06T10:00:00Z');
    // Fake table: a row matches only while its expires_at is later than the clock the caller passes in.
    const db = {
      query: async (_sql: string, params: unknown[]) => {
        const hit = params[0] === 'jti-1' && expires.getTime() > (params[1] as Date).getTime();
        return { rows: hit ? [{ '?column?': 1 }] : [], rowCount: hit ? 1 : 0 };
      },
    };
    expect(await repo.isRevoked(db as never, 'jti-1', new Date('2026-12-06T09:59:00Z'))).toBe(true);
    expect(await repo.isRevoked(db as never, 'jti-1', new Date('2026-12-06T10:00:01Z'))).toBe(false);
  });

  it('purges only entries whose token has expired, in batches of the configured size', async () => {
    const seen: unknown[][] = [];
    const db = {
      query: async (_sql: string, params: unknown[]) => {
        seen.push(params);
        return { rowCount: 0 };
      },
    };
    const now = new Date('2026-12-06T10:00:00Z');
    await new AccessRevocationRepository().purgeExpired(db as never, 500, now);
    expect(seen[0]).toEqual([now, 500]);
  });
});

describe('ending a session records its live access tokens', () => {
  it('writes the family access tokens to the revocation list before ending the family', async () => {
    const statements: string[] = [];
    const db = {
      query: async (sql: string) => {
        statements.push(sql);
        return { rows: [], rowCount: 0 };
      },
    };
    await new RefreshTokenRepository().revokeFamily(db as never, 'family-1');
    expect(statements[0]).toContain('INSERT INTO revoked_access_tokens');
    expect(statements[0]).toContain('access_expires_at > now()');
    expect(statements[1]).toContain('UPDATE refresh_tokens SET revoked_at');
  });

  it('a refresh stores the id and expiry of the access token it issues', async () => {
    const inserted: Array<Record<string, unknown>> = [];
    const expiresAt = new Date(Date.now() + 900_000);
    const tokens = { signAccess: async (userId: string) => ({ token: `access:${userId}`, jti: 'jti-new', expiresAt }) };
    const stored = { id: 't1', userId: USER, familyId: 'f1', expiresAt: new Date(Date.now() + 86_400_000), revokedAt: null };
    const refreshTokens = {
      findForUpdate: async () => stored,
      familyStartedAt: async () => new Date(Date.now() - 60_000),
      revoke: async () => undefined,
      revokeFamily: async () => undefined,
      familyHasLiveToken: async () => true,
      insert: async (_db: unknown, p: Record<string, unknown>) => {
        inserted.push(p);
      },
    };
    const config = { refreshReuseGraceSeconds: 30, refreshAbsoluteTtlDays: 30, refreshTtlDays: 7, jwtAccessTtlSeconds: 900 };
    const pool = { connect: async () => ({ query: async () => ({ rows: [] }), release: () => undefined }) };
    const svc = new AuthService(
      pool as never,
      config as never,
      tokens as never,
      { loadPrincipal: async (_db: unknown, id: string) => ({ id }), singleSessionEnabled: async () => false } as never,
      refreshTokens as never,
      {} as never,
      {} as never,
      { generate: () => 'new-token', digest: (v: string) => v } as never,
      {} as never,
      {} as never,
      { insertMany: async () => [] } as never,
    );
    await svc.refresh('old-token');
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({ accessJti: 'jti-new', accessExpiresAt: expiresAt, familyId: 'f1', tokenHash: 'new-token' });
  });
});

describe('retention keeps the revocation list short', () => {
  it('RetentionService purges expired revocation entries and reports the count', async () => {
    const calls: number[] = [];
    const revocations = {
      purgeExpired: async (_db: unknown, limit: number) => {
        calls.push(limit);
        return calls.length === 1 ? 3 : 0;
      },
    };
    const svc = new RetentionService(
      {} as never,
      { purgeOld: async () => 0 } as never,
      { purgeStaleLoginAttempts: async () => 0 } as never,
      revocations as never,
      { purgeExpiredChallenges: async () => 0 } as never,
      { purgeExpired: async () => 0 } as never,
      { refreshDays: 30, loginAttemptHours: 24, batchSize: 3 },
    );
    expect(await svc.purgeOnce()).toEqual({ refreshTokens: 0, loginAttempts: 0, revokedAccessTokens: 3, totpChallenges: 0, idempotencyKeys: 0 });
    expect(calls).toEqual([3, 3]);
  });
});
