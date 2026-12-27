import type pg from 'pg';
import type { AppConfig } from '../../config/env.js';
import { forbidden, unauthorized } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { AccessTokenSigner, PasswordHasher, RefreshTokenCodec } from '../ports.js';
import type { Principal } from '../../domain/authorization.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { UserRepository } from '../../infrastructure/repositories/user-repository.js';
import type { RefreshTokenRepository } from '../../infrastructure/repositories/refresh-token-repository.js';
import { randomUUID } from 'node:crypto';
import { can } from '../../domain/capabilities.js';
import { assertUserInScope } from '../user-scope.js';
import { normalizeEmail } from '../../domain/identity-text.js';
import { MS_PER_SECOND } from '../../shared/constants.js';
import type { IntegrationSecret } from '../../infrastructure/security/integration-secret.js';
import type { TotpRepository, TotpRecord } from '../../infrastructure/repositories/totp-repository.js';

import type { TokenPair, LoginOutcome } from './part_2.js';

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
export class AuthService {
constructor(
     readonly pool: pg.Pool,
     readonly config: AppConfig,
     readonly tokens: AccessTokenSigner,
     readonly users: UserRepository,
     readonly refreshTokens: RefreshTokenRepository,
     readonly audit: AuditRepository,
     readonly hasher: PasswordHasher,
     readonly refreshCodec: RefreshTokenCodec,
     readonly totp: TotpRepository,
    /** Seals TOTP secrets the way integration secrets are sealed: AES-256-GCM under the installation key. */
     readonly secrets: IntegrationSecret,
  ) {}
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
 async familyOf(token: string | null): Promise<string | null> {
    if (!token) return null;
    const stored = await this.refreshTokens.findForUpdate(this.pool, this.refreshCodec.digest(token));
    return stored?.familyId ?? null;
  }
 loginScopes(email: string, address: string): Array<{ key: string; max: number; clearOnSuccess: boolean }> {
    const digest = (scope: string) => this.refreshCodec.digest(scope);
    return [
      { key: digest(`pair|${email}|${address}`), max: this.config.loginMaxFailures, clearOnSuccess: true },
      { key: digest(`account|${email}`), max: this.config.loginAccountMaxFailures, clearOnSuccess: true },
      { key: digest(`address|${address}`), max: this.config.loginIpMaxFailures, clearOnSuccess: false },
    ];
  }
async burnPasswordCheck(password: string): Promise<void> {
    await this.hasher.verify(await this.dummyHash(), password);
  }
 dummyHashPromise: Promise<string> | null = null;
 dummyHash(): Promise<string> {
    this.dummyHashPromise ??= this.hasher.hash(randomUUID());
    return this.dummyHashPromise;
  }
 async inReuseGrace(tx: pg.PoolClient, revokedAt: Date, familyId: string): Promise<boolean> {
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
}
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
export interface AuthService {
  verifyTwoFactor(challengeToken: string, code: string, clientAddress: string): Promise<TokenPair>;
  login(email: string, password: string, clientAddress: string): Promise<LoginOutcome>;
  refresh(refreshToken: string): Promise<TokenPair>;
  beginTotpEnrollment(userId: string, password: string): Promise<{ secret: string; otpauthUri: string; qrModules: string[]; expiresInSeconds: number }>;
  spendCode(tx: pg.PoolClient, userId: string, second: TotpRecord, code: string): Promise<'totp' | 'recovery' | null>;
  confirmTotpEnrollment(userId: string, code: string): Promise<{ recoveryCodes: string[] }>;
  adminResetTwoFactor(p: Principal, userId: string): Promise<{ wasEnabled: boolean }>;
  issue(userId: string, familyId: string, db?: pg.Pool | pg.PoolClient): Promise<TokenPair>;
  changePassword(userId: string, currentPassword: string, newPassword: string): Promise<TokenPair>;
  adminResetPassword(p: Principal, userId: string): Promise<{ temporaryPassword: string }>;
  provePasswordAndCode(tx: pg.PoolClient, userId: string, password: string, code: string): Promise<TotpRecord>;
  disableTotp(userId: string, password: string, code: string, currentRefreshToken: string | null): Promise<void>;
  regenerateRecoveryCodes(userId: string, password: string, code: string): Promise<{ recoveryCodes: string[] }>;
  totpStatus(userId: string): Promise<{ enabled: boolean; enabledAt: string | null; recoveryCodesLeft: number; enrollmentPending: boolean }>;
  issueRecoveryCodes(tx: pg.PoolClient, userId: string): Promise<string[]>;
}

const __proto_AuthService_verifyTwoFactor: AuthService['verifyTwoFactor'] = async function(this: AuthService, challengeToken: string, code: string, clientAddress: string) {
    const tokenHash = this.refreshCodec.digest(challengeToken);
    const challenge = await this.totp.findChallenge(this.pool, tokenHash);
    if (!challenge || challenge.expiresAt < new Date()) {
      if (challenge) await this.totp.deleteChallenge(this.pool, tokenHash);
      throw unauthorized('Invalid credentials');
    }
    const ctx = await this.users.policyContext(this.pool, challenge.userId);
    const scopes = this.loginScopes(normalizeEmail(ctx?.email ?? ''), clientAddress);
    const locked = await this.users.lockedAttemptKeys(this.pool, scopes.map((s) => s.key));
    const outcome = await withTransaction(this.pool, async (tx): Promise<TokenPair | 'refused'> => {
      // Locked inside the transaction, so the same challenge presented twice at once is spent once.
      const live = await this.totp.findChallengeForUpdate(tx, tokenHash);
      if (!live || live.expiresAt < new Date()) {
        if (live) await this.totp.deleteChallenge(tx, tokenHash);
        return 'refused';
      }
      const principal = await this.users.loadPrincipal(tx, challenge.userId);
      const second = principal ? await this.totp.find(tx, challenge.userId) : null;
      const method =
        principal && second?.enabledAt && !scopes.some((s) => locked.has(s.key))
          ? await this.spendCode(tx, challenge.userId, second, code)
          : null;
      if (!method) {
        const attempts = await this.totp.registerChallengeFailure(tx, tokenHash);
        for (const s of scopes) {
          if (!locked.has(s.key)) await this.users.registerFailure(tx, s.key, s.max, this.config.loginLockMinutes);
        }
        if (attempts >= this.config.totp.challengeMaxAttempts) {
          await this.totp.deleteChallenge(tx, tokenHash);
          await this.audit.append(tx, {
            actorId: challenge.userId, entity: 'user', entityId: challenge.userId,
            action: 'totp_challenge_exhausted', before: null, after: { attempts },
          });
        }
        return 'refused';
      }
      await this.totp.deleteChallenge(tx, tokenHash);
      if (method === 'recovery') {
        await this.audit.append(tx, {
          actorId: challenge.userId, entity: 'user', entityId: challenge.userId,
          action: 'totp_recovery_code_used', before: null,
          after: { recoveryCodesLeft: await this.totp.recoveryCodesLeft(tx, challenge.userId) },
        });
      }
      return this.issue(challenge.userId, randomUUID(), tx);
    });
    if (outcome === 'refused') throw unauthorized('Invalid credentials');
    return outcome;
  };
try { AuthService.prototype.verifyTwoFactor = __proto_AuthService_verifyTwoFactor; } catch { queueMicrotask(() => { AuthService.prototype.verifyTwoFactor = __proto_AuthService_verifyTwoFactor; }); }
