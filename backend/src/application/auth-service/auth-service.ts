import { __AuthService_login as __delegate_AuthService_login, __AuthService_refresh as __delegate_AuthService_refresh, __AuthService_verifyPin as __delegate_AuthService_verifyPin, __AuthService_issue as __delegate_AuthService_issue } from './login-and-pin.js';
import { __AuthService_changePassword as __delegate_AuthService_changePassword, __AuthService_adminResetPassword as __delegate_AuthService_adminResetPassword } from './password-and-recovery.js';
import { __AuthService_setPin as __delegate_AuthService_setPin, __AuthService_changePin as __delegate_AuthService_changePin, __AuthService_pinStatus as __delegate_AuthService_pinStatus, __AuthService_adminResetPin as __delegate_AuthService_adminResetPin } from './pin-enrollment.js';
import type pg from 'pg';
import type { AppConfig } from '../../config/env.js';
import { forbidden } from '../../shared/errors.js';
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
import { MS_PER_SECOND } from '../../shared/constants.js';
import type { PinRepository } from '../../infrastructure/repositories/pin-repository.js';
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
     readonly pin: PinRepository,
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

  verifyPin(challengeToken: string, pin: string, clientAddress: string): Promise<TokenPair> { return __delegate_AuthService_verifyPin.call(this, challengeToken, pin, clientAddress); }
  login(email: string, password: string, clientAddress: string): Promise<LoginOutcome> { return __delegate_AuthService_login.call(this, email, password, clientAddress); }
  refresh(refreshToken: string): Promise<TokenPair> { return __delegate_AuthService_refresh.call(this, refreshToken); }
  setPin(userId: string, password: string, pin: string): Promise<{ enabled: boolean }> { return __delegate_AuthService_setPin.call(this, userId, password, pin); }
  changePin(userId: string, currentPin: string, newPin: string): Promise<{ enabled: boolean }> { return __delegate_AuthService_changePin.call(this, userId, currentPin, newPin); }
  pinStatus(userId: string): Promise<{ enabled: boolean; lockedUntil: string | null }> { return __delegate_AuthService_pinStatus.call(this, userId); }
  adminResetPin(p: Principal, userId: string): Promise<{ wasEnabled: boolean }> { return __delegate_AuthService_adminResetPin.call(this, p, userId); }
  issue(userId: string, familyId: string, db?: pg.Pool | pg.PoolClient): Promise<TokenPair> { return __delegate_AuthService_issue.call(this, userId, familyId, db); }
  changePassword(userId: string, currentPassword: string, newPassword: string): Promise<TokenPair> { return __delegate_AuthService_changePassword.call(this, userId, currentPassword, newPassword); }
  adminResetPassword(p: Principal, userId: string): Promise<{ temporaryPassword: string }> { return __delegate_AuthService_adminResetPassword.call(this, p, userId); }
}
