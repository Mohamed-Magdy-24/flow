import type pg from 'pg';
import { AppError, locked, unauthorized } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { randomUUID } from 'node:crypto';
import { normalizeEmail } from '../../domain/identity-text.js';
import { MS_PER_DAY, MS_PER_MINUTE, MS_PER_SECOND } from '../../shared/constants.js';
import { AccountStatus } from '../../domain/account-status.js';
import { AuthService } from './auth-service.js';
import type { TokenPair } from './password-and-recovery.js';

export const __AuthService_login: AuthService['login'] = async function(this: AuthService, email: string, password: string, clientAddress: string) {
  const normalized = normalizeEmail(email);
  const scopes = this.loginScopes(normalized, clientAddress);
  const lockedKeys = await this.users.lockedAttemptKeys(this.pool, scopes.map((s) => s.key));
  const record = await this.users.findAuthByEmail(this.pool, normalized);
  const matches = await this.hasher.verify(record?.passwordHash ?? (await this.dummyHash()), password);
  const anyLocked = scopes.some((s) => lockedKeys.has(s.key));
  if (!record || record.status !== AccountStatus.Active || !matches || anyLocked) {
    // A counter that is already locked is not counted again, so its lock is not extended by the attempts made during it.
    for (const s of scopes) {
      if (!lockedKeys.has(s.key)) await this.users.registerFailure(this.pool, s.key, s.max, this.config.loginLockMinutes);
    }
    throw unauthorized('Invalid credentials');
  }
  for (const s of scopes) {
    if (s.clearOnSuccess) await this.users.clearFailures(this.pool, s.key);
  }
  // The password is proven. An account with a PIN still owes it: no session is issued here, only a
  // short-lived challenge the PIN is presented against.
  const second = await this.pin.find(this.pool, record.id);
  if (second) {
    const challengeToken = this.refreshCodec.generate();
    await this.pin.createChallenge(
      this.pool,
      this.refreshCodec.digest(challengeToken),
      record.id,
      new Date(Date.now() + this.config.pin.challengeTtlSeconds * MS_PER_SECOND),
    );
    return { kind: 'pin', challengeToken, expiresIn: this.config.pin.challengeTtlSeconds };
  }
  return { kind: 'session', pair: await this.issue(record.id, randomUUID()) };
};

export const __AuthService_refresh: AuthService['refresh'] = async function(this: AuthService, refreshToken: string) {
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
};

/**
 * The PIN step. The challenge proves the password was just proved; the PIN proves the person. A wrong
 * PIN names what is wrong and what to do, and the count lives on the account, so closing the browser
 * and starting again does not reset it.
 */
export const __AuthService_verifyPin: AuthService['verifyPin'] = async function(this: AuthService, challengeToken: string, pin: string, clientAddress: string) {
  const tokenHash = this.refreshCodec.digest(challengeToken);
  const challenge = await this.pin.findChallenge(this.pool, tokenHash);
  if (!challenge || challenge.expiresAt < new Date()) {
    if (challenge) await this.pin.deleteChallenge(this.pool, tokenHash);
    throw unauthorized('That sign-in has expired. Enter your password again.');
  }
  const ctx = await this.users.policyContext(this.pool, challenge.userId);
  const scopes = this.loginScopes(normalizeEmail(ctx?.email ?? ''), clientAddress);
  const lockedKeys = await this.users.lockedAttemptKeys(this.pool, scopes.map((s) => s.key));
  const outcome = await withTransaction(this.pool, async (tx): Promise<TokenPair | 'wrong' | 'locked' | 'refused'> => {
    // Locked inside the transaction, so the same challenge presented twice at once is spent once.
    const live = await this.pin.findChallengeForUpdate(tx, tokenHash);
    if (!live || live.expiresAt < new Date()) {
      if (live) await this.pin.deleteChallenge(tx, tokenHash);
      return 'refused';
    }
    const principal = await this.users.loadPrincipal(tx, challenge.userId);
    const second = principal ? await this.pin.find(tx, challenge.userId) : null;
    if (!second || scopes.some((s) => lockedKeys.has(s.key))) return 'refused';
    if (second.lockedUntil && second.lockedUntil > new Date()) return 'locked';
    if (!(await this.hasher.verify(second.pinHash, pin))) {
      const after = await this.pin.recordFailure(tx, challenge.userId, this.config.pin.maxAttempts, this.config.pin.lockMinutes);
      const attempts = await this.pin.failChallenge(tx, tokenHash);
      for (const s of scopes) {
        if (!lockedKeys.has(s.key)) await this.users.registerFailure(tx, s.key, s.max, this.config.loginLockMinutes);
      }
      if (attempts >= this.config.pin.challengeMaxAttempts || after.lockedUntil) {
        await this.pin.deleteChallenge(tx, tokenHash);
      }
      if (after.lockedUntil) {
        await this.audit.append(tx, {
          actorId: challenge.userId, entity: 'user', entityId: challenge.userId,
          action: 'pin_locked', before: null, after: { failedAttempts: after.failedAttempts },
        });
      }
      return after.lockedUntil ? 'locked' : 'wrong';
    }
    await this.pin.clearFailures(tx, challenge.userId);
    await this.pin.deleteChallenge(tx, tokenHash);
    return this.issue(challenge.userId, randomUUID(), tx);
  });
  if (outcome === 'locked') {
    const second = await this.pin.find(this.pool, challenge.userId);
    const minutes = Math.max(1, Math.ceil(((second?.lockedUntil?.getTime() ?? 0) - Date.now()) / MS_PER_MINUTE));
    throw locked(`Too many wrong PINs. Try again in ${minutes} minutes, or ask an administrator to reset it.`, { pin: 'locked' });
  }
  if (outcome === 'wrong') {
    throw new AppError('unauthorized', 'The PIN is wrong. Check the digits and try again.', { pin: 'wrong' });
  }
  if (outcome === 'refused') throw unauthorized('That sign-in has expired. Enter your password again.');
  return outcome;
};

export const __AuthService_issue: AuthService['issue'] = async function(this: AuthService, userId: string, familyId: string, db: pg.Pool | pg.PoolClient = this.pool) {
  const refreshToken = this.refreshCodec.generate();
  const access = await this.tokens.signAccess(userId);
  // Single-session (#45): an account that turned it on keeps only this
  // sign-in. Every issue path funnels here — password login, the PIN step,
  // password change and refresh — so a new sign-in ends the previous one
  // (access tokens included) and a refresh re-asserts it.
  if (await this.users.singleSessionEnabled(db, userId)) await this.refreshTokens.revokeAllForUser(db, userId, familyId);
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
};
