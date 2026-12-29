import { __AuthService_login as __delegate_AuthService_login, __AuthService_refresh as __delegate_AuthService_refresh, __AuthService_beginTotpEnrollment as __delegate_AuthService_beginTotpEnrollment, __AuthService_spendCode as __delegate_AuthService_spendCode, __AuthService_confirmTotpEnrollment as __delegate_AuthService_confirmTotpEnrollment, __AuthService_adminResetTwoFactor as __delegate_AuthService_adminResetTwoFactor, __AuthService_issue as __delegate_AuthService_issue } from './login-and-totp-enrollment.js';
import { __AuthService_changePassword as __delegate_AuthService_changePassword, __AuthService_adminResetPassword as __delegate_AuthService_adminResetPassword, __AuthService_provePasswordAndCode as __delegate_AuthService_provePasswordAndCode, __AuthService_disableTotp as __delegate_AuthService_disableTotp, __AuthService_regenerateRecoveryCodes as __delegate_AuthService_regenerateRecoveryCodes, __AuthService_totpStatus as __delegate_AuthService_totpStatus, __AuthService_issueRecoveryCodes as __delegate_AuthService_issueRecoveryCodes } from './password-and-recovery.js';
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
import { runAsSystem } from '../../shared/tenant-context.js';
import { normalizeEmail } from '../../domain/identity-text.js';
import { MS_PER_SECOND } from '../../shared/constants.js';
import type { IntegrationSecret } from '../../infrastructure/security/integration-secret.js';
import type { TotpRepository, TotpRecord } from '../../infrastructure/repositories/totp-repository.js';
import type { NotificationRepository } from '../../infrastructure/repositories/notification-repository.js';

import type { TokenPair, LoginOutcome } from './password-and-recovery.js';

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
    /** Security notices to the account an administrator just changed. */
     readonly notifications: NotificationRepository,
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
async singleSession(userId: string): Promise<{ enabled: boolean }> {
    return { enabled: await this.users.singleSessionEnabled(this.pool, userId) };
  }
async setSingleSession(userId: string, enabled: boolean, currentRefreshToken: string | null): Promise<{ enabled: boolean }> {
    // A client that does not present its refresh cookie (mobile) must not
    // sign itself out by turning this on: keep its newest session then.
    const currentFamily = await this.familyOf(currentRefreshToken)
      ?? (await this.refreshTokens.activeSessions(this.pool, userId, 1))[0]?.familyId ?? null;
    await withTransaction(this.pool, async (tx) => {
      await this.users.setSingleSession(tx, userId, enabled);
      // Turning it on takes effect now, not at the next sign-in: every other
      // session ends here, access tokens included (revokeAllForUser records them).
      if (enabled) await this.refreshTokens.revokeAllForUser(tx, userId, currentFamily);
      await this.audit.append(tx, { actorId: userId, entity: 'user', entityId: userId, action: enabled ? 'enable_single_session' : 'disable_single_session', before: { singleSession: !enabled }, after: { singleSession: enabled } });
    });
    return { enabled };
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
    // The by-hash accessor answers only under the system context (119);
    // presenting the refresh token is the credential, and callers here
    // are the authenticated session routes acting on their own token.
    const stored = await runAsSystem(() =>
      this.refreshTokens.findForUpdate(this.pool, this.refreshCodec.digest(token)));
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

  verifyTwoFactor(challengeToken: string, code: string, clientAddress: string): Promise<TokenPair> { return __AuthService_verifyTwoFactor.call(this, challengeToken, code, clientAddress); }
  login(email: string, password: string, clientAddress: string): Promise<LoginOutcome> { return __delegate_AuthService_login.call(this, email, password, clientAddress); }
  refresh(refreshToken: string): Promise<TokenPair> { return __delegate_AuthService_refresh.call(this, refreshToken); }
  beginTotpEnrollment(userId: string, password: string): Promise<{ secret: string; otpauthUri: string; qrModules: string[]; expiresInSeconds: number }> { return __delegate_AuthService_beginTotpEnrollment.call(this, userId, password); }
  spendCode(tx: pg.PoolClient, userId: string, second: TotpRecord, code: string): Promise<'totp' | 'recovery' | null> { return __delegate_AuthService_spendCode.call(this, tx, userId, second, code); }
  confirmTotpEnrollment(userId: string, code: string): Promise<{ recoveryCodes: string[] }> { return __delegate_AuthService_confirmTotpEnrollment.call(this, userId, code); }
  adminResetTwoFactor(p: Principal, userId: string): Promise<{ wasEnabled: boolean }> { return __delegate_AuthService_adminResetTwoFactor.call(this, p, userId); }
  issue(userId: string, familyId: string, db?: pg.Pool | pg.PoolClient): Promise<TokenPair> { return __delegate_AuthService_issue.call(this, userId, familyId, db); }
  changePassword(userId: string, currentPassword: string, newPassword: string): Promise<TokenPair> { return __delegate_AuthService_changePassword.call(this, userId, currentPassword, newPassword); }
  adminResetPassword(p: Principal, userId: string): Promise<{ temporaryPassword: string }> { return __delegate_AuthService_adminResetPassword.call(this, p, userId); }
  provePasswordAndCode(tx: pg.PoolClient, userId: string, password: string, code: string): Promise<TotpRecord> { return __delegate_AuthService_provePasswordAndCode.call(this, tx, userId, password, code); }
  disableTotp(userId: string, password: string, code: string, currentRefreshToken: string | null): Promise<void> { return __delegate_AuthService_disableTotp.call(this, userId, password, code, currentRefreshToken); }
  regenerateRecoveryCodes(userId: string, password: string, code: string): Promise<{ recoveryCodes: string[] }> { return __delegate_AuthService_regenerateRecoveryCodes.call(this, userId, password, code); }
  totpStatus(userId: string): Promise<{ enabled: boolean; enabledAt: string | null; recoveryCodesLeft: number; enrollmentPending: boolean }> { return __delegate_AuthService_totpStatus.call(this, userId); }
  issueRecoveryCodes(tx: pg.PoolClient, userId: string): Promise<string[]> { return __delegate_AuthService_issueRecoveryCodes.call(this, tx, userId); }
}


export const __AuthService_verifyTwoFactor: AuthService['verifyTwoFactor'] = async function(this: AuthService, challengeToken: string, code: string, clientAddress: string) {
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
