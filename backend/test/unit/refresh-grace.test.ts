import { describe, expect, it } from 'vitest';
import { AuthService } from '../../src/application/auth-service.js';

type Stored = { id: string; userId: string; familyId: string; expiresAt: Date; revokedAt: Date | null };

/** Builds a refresh service over fakes. `revokedMsAgo` is how long ago the presented token was rotated (null = still live). */
function build(opts: { revokedMsAgo: number | null; graceSeconds: number; familyLive: boolean }) {
  const revokedFamilies: string[] = [];
  const inserted: string[] = [];
  const stored: Stored = {
    id: 't1',
    userId: 'u1',
    familyId: 'f1',
    expiresAt: new Date(Date.now() + 86_400_000),
    revokedAt: opts.revokedMsAgo === null ? null : new Date(Date.now() - opts.revokedMsAgo),
  };
  const pool = { connect: async () => ({ query: async () => ({ rows: [] }), release: () => undefined }) };
  const config = {
    refreshReuseGraceSeconds: opts.graceSeconds,
    refreshAbsoluteTtlDays: 30,
    refreshTtlDays: 7,
    jwtAccessTtlSeconds: 900,
  };
  const tokens = { signAccess: async (userId: string) => ({ token: `access:${userId}`, jti: `jti-${userId}`, expiresAt: new Date(Date.now() + 900_000) }) };
  const users = {
    loadPrincipal: async (_db: unknown, userId: string) => ({ id: userId }),
    singleSessionEnabled: async () => false,
  };
  const refreshTokens = {
    findForUpdate: async () => stored,
    familyStartedAt: async () => new Date(Date.now() - 60_000),
    revoke: async () => undefined,
    revokeFamily: async (_db: unknown, familyId: string) => {
      revokedFamilies.push(familyId);
    },
    familyHasLiveToken: async () => opts.familyLive,
    insert: async (_db: unknown, p: { tokenHash: string }) => {
      inserted.push(p.tokenHash);
    },
  };
  const codec = { generate: () => 'new-token', digest: (v: string) => v };
  const svc = new AuthService(
    pool as never,
    config as never,
    tokens as never,
    users as never,
    refreshTokens as never,
    {} as never,
    {} as never,
    codec as never,
    {} as never,
    {} as never,
      { insertMany: async () => [] } as never,
    );
  return { svc, revokedFamilies, inserted };
}

describe('refresh token reuse grace window', () => {
  it('a token rotated a moment ago still gets a session while the sign-in is alive', async () => {
    const { svc, revokedFamilies, inserted } = build({ revokedMsAgo: 2_000, graceSeconds: 30, familyLive: true });
    const pair = await svc.refresh('old-token');
    expect(pair.accessToken).toBe('access:u1');
    expect(inserted.length).toBe(1);
    expect(revokedFamilies).toEqual([]);
  });

  it('a token rotated before the grace window ends the whole sign-in', async () => {
    const { svc, revokedFamilies } = build({ revokedMsAgo: 60_000, graceSeconds: 30, familyLive: true });
    await expect(svc.refresh('old-token')).rejects.toThrow('Invalid refresh token');
    expect(revokedFamilies).toEqual(['f1']);
  });

  it('inside the window, a family that was logged out or reused is still ended', async () => {
    const { svc, revokedFamilies, inserted } = build({ revokedMsAgo: 2_000, graceSeconds: 30, familyLive: false });
    await expect(svc.refresh('old-token')).rejects.toThrow('Invalid refresh token');
    expect(revokedFamilies).toEqual(['f1']);
    expect(inserted).toEqual([]);
  });

  it('with the window set to 0, a rotated token is always reuse', async () => {
    const { svc, revokedFamilies } = build({ revokedMsAgo: 1_000, graceSeconds: 0, familyLive: true });
    await expect(svc.refresh('old-token')).rejects.toThrow('Invalid refresh token');
    expect(revokedFamilies).toEqual(['f1']);
  });

  it('a live token refreshes normally and is not treated as reuse', async () => {
    const { svc, revokedFamilies } = build({ revokedMsAgo: null, graceSeconds: 30, familyLive: true });
    await svc.refresh('live-token');
    expect(revokedFamilies).toEqual([]);
  });
});
