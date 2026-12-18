import type pg from 'pg';
import type { AppConfig } from '../config/env.js';
import { conflict, forbidden, invalid, unauthorized } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AccessTokenSigner, PasswordHasher, RefreshTokenCodec } from './ports.js';
import type { Principal } from '../domain/authorization.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { RefreshTokenRepository } from '../infrastructure/repositories/refresh-token-repository.js';
import { randomBytes, randomUUID } from 'node:crypto';
import { can } from '../domain/capabilities.js';
import { assertUserInScope } from './user-scope.js';
import { passwordProblems } from '../domain/password-policy.js';
import { normalizeEmail } from '../domain/identity-text.js';
import { MS_PER_DAY, MS_PER_MINUTE, MS_PER_SECOND, SECONDS_PER_MINUTE } from '../shared/constants.js';
import type { IntegrationSecret } from '../infrastructure/security/integration-secret.js';
import type { TotpRepository, TotpRecord } from '../infrastructure/repositories/totp-repository.js';
import {
  base32Decode,
  isRecoveryCodeShape,
  newRecoveryCode,
  newTotpSecret,
  normalizeRecoveryCode,
  otpauthUri,
  qrModules,
  verifyTotp,
} from '../domain/totp.js';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

/**
 * A password sign-in either finishes, or owes a second factor. The challenge token is the only
 * handle on the half-finished sign-in: it is stored hashed, dies on first success, on expiry, or
 * when its code attempts run out, and it grants nothing by itself.
 */
export type LoginOutcome =
  | { kind: 'session'; pair: TokenPair }
  | { kind: 'two_factor'; challengeToken: string; expiresIn: number };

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
    private readonly totp: TotpRepository,
    /** Seals TOTP secrets the way integration secrets are sealed: AES-256-GCM under the installation key. */
    private readonly secrets: IntegrationSecret,
  ) {}

  /**
   * Changes the password, ends every other session (including the one that was open before), and signs this device in again.
   * The current password must be right, and the new one must pass the password policy and differ from the current one.
   */
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<TokenPair> {
    return withTransaction(this.pool, async (tx) => {
      const current = await this.users.passwordHashFor(tx, userId);
      if (!current) throw unauthorized('Invalid credentials');
      if (!(await this.hasher.verify(current, currentPassword))) throw invalid('The current password is wrong', { currentPassword: 'wrong' });
      if (await this.hasher.verify(current, newPassword)) throw invalid('The new password must be different from the current one', { newPassword: 'same_as_current' });
      const ctx = await this.users.policyContext(tx, userId);
      const problems = passwordProblems(newPassword, ctx ?? {});
      if (problems.length) throw invalid('The new password is not strong enough', { newPassword: problems[0] ?? 'weak' });
      const newHash = await this.hasher.hash(newPassword);
      await this.users.setPasswordHash(tx, userId, newHash, false);
      await this.refreshTokens.revokeAllForUser(tx, userId, null);
      await this.audit.append(tx, { actorId: userId, entity: 'user', entityId: userId, action: 'change_password', before: null, after: { sessionsEnded: 'all_others' } });
      return this.issue(userId, randomUUID(), tx);
    });
  }

  /** Admin resets someone's password: a one-time temporary password is returned to the admin, and every session ends. */
  async adminResetPassword(p: Principal, userId: string): Promise<{ temporaryPassword: string }> {
    if (!can(p, 'users.resetPassword')) throw forbidden('Resetting passwords is not allowed for this account');
    if (userId === p.id) throw forbidden('Use the change-password flow for your own account');
    await assertUserInScope(this.pool, p, userId);
    const top = await this.pool.query(`SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.top_approver AND r.active`, [userId]);
    if (top.rows.length) throw forbidden('Top approver passwords cannot be reset here');
    const temp = randomBytes(9).toString('base64url');
    const hash = await this.hasher.hash(temp);
    await withTransaction(this.pool, async (tx) => {
      await this.users.setPasswordHash(tx, userId, hash, true);
      await this.refreshTokens.revokeAllForUser(tx, userId, null);
      await this.audit.append(tx, { actorId: p.id, entity: 'user', entityId: userId, action: 'admin_reset_password', before: null, after: { sessionsEnded: 'all' } });
    });
    return { temporaryPassword: temp };
  }

  /** Admin ends every signed-in session of an account. */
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

  private async familyOf(token: string | null): Promise<string | null> {
    if (!token) return null;
    const stored = await this.refreshTokens.findForUpdate(this.pool, this.refreshCodec.digest(token));
    return stored?.familyId ?? null;
  }

  /**
   * Signs in by email and password. Three counters run side by side: one per (email, address) pair (the normal lock),
   * one per account (a higher backstop that applies across addresses), and one per address. Any locked counter gives the same answer as a wrong password. One password
   * check always runs, locked or not, so the response time does not reveal an unknown email or a lock.
   */
  async login(email: string, password: string, clientAddress: string): Promise<LoginOutcome> {
    const normalized = normalizeEmail(email);
    const scopes = this.loginScopes(normalized, clientAddress);
    const locked = await this.users.lockedAttemptKeys(this.pool, scopes.map((s) => s.key));
    const record = await this.users.findAuthByEmail(this.pool, normalized);
    const matches = await this.hasher.verify(record?.passwordHash ?? (await this.dummyHash()), password);
    const anyLocked = scopes.some((s) => locked.has(s.key));
    if (!record || record.status !== 'active' || !matches || anyLocked) {
      // A counter that is already locked is not counted again, so its lock is not extended by the attempts made during it.
      for (const s of scopes) {
        if (!locked.has(s.key)) await this.users.registerFailure(this.pool, s.key, s.max, this.config.loginLockMinutes);
      }
      throw unauthorized('Invalid credentials');
    }
    for (const s of scopes) {
      if (s.clearOnSuccess) await this.users.clearFailures(this.pool, s.key);
    }
    // The password is proven. An account with a second factor still owes a code: no session is
    // issued here, only a short-lived challenge the code is presented against.
    const second = await this.totp.find(this.pool, record.id);
    if (second?.enabledAt) {
      const challengeToken = this.refreshCodec.generate();
      await this.totp.createChallenge(
        this.pool,
        this.refreshCodec.digest(challengeToken),
        record.id,
        new Date(Date.now() + this.config.totp.challengeTtlSeconds * MS_PER_SECOND),
      );
      return { kind: 'two_factor', challengeToken, expiresIn: this.config.totp.challengeTtlSeconds };
    }
    return { kind: 'session', pair: await this.issue(record.id, randomUUID()) };
  }

  /**
   * The second half of a sign-in: a TOTP code (or a single-use recovery code) presented against
   * the challenge the password step issued. A wrong code counts against the same lockout counters
   * as a wrong password and against the challenge itself, which dies when its attempts run out.
   * Every refusal reads the same, so the answer does not say which part was wrong.
   */
  async verifyTwoFactor(challengeToken: string, code: string, clientAddress: string): Promise<TokenPair> {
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
  }

  /**
   * Checks a code against the live secret (or the recovery codes) and spends it: a TOTP counter
   * is accepted once, a recovery code once ever. Returns which kind matched, or null.
   */
  private async spendCode(
    tx: pg.PoolClient,
    userId: string,
    second: TotpRecord,
    code: string,
  ): Promise<'totp' | 'recovery' | null> {
    if (isRecoveryCodeShape(code)) {
      const spent = await this.totp.spendRecoveryCode(tx, userId, this.refreshCodec.digest(normalizeRecoveryCode(code)));
      return spent ? 'recovery' : null;
    }
    const secret = second.secretSealed ? this.secrets.open(second.secretSealed) : null;
    const bytes = secret ? base32Decode(secret) : null;
    if (!bytes) return null;
    const counter = verifyTotp(bytes, code, this.config.totp);
    if (counter === null) return null;
    // A code at or before the last accepted counter is a replay, even inside its validity window.
    if (second.lastCounter !== null && counter <= second.lastCounter) return null;
    await this.totp.spendCounter(tx, userId, counter);
    return 'totp';
  }

  /** Where this account stands with its second factor. Never carries the secret. */
  async totpStatus(userId: string): Promise<{ enabled: boolean; enabledAt: string | null; recoveryCodesLeft: number; enrollmentPending: boolean }> {
    const second = await this.totp.find(this.pool, userId);
    return {
      enabled: Boolean(second?.enabledAt),
      enabledAt: second?.enabledAt?.toISOString() ?? null,
      recoveryCodesLeft: second?.enabledAt ? await this.totp.recoveryCodesLeft(this.pool, userId) : 0,
      enrollmentPending: Boolean(second?.pendingSecretSealed && second.pendingExpiresAt && second.pendingExpiresAt > new Date()),
    };
  }

  /**
   * Starts enrollment. The password is asked again, so a borrowed session cannot quietly attach
   * an authenticator. The secret is returned once, sealed at rest, and only becomes live when
   * confirmTotpEnrollment proves a code from it; until then sign-in is unchanged.
   */
  async beginTotpEnrollment(
    userId: string,
    password: string,
  ): Promise<{ secret: string; otpauthUri: string; qrModules: string[]; expiresInSeconds: number }> {
    if (!this.secrets.available) throw conflict('Two-factor authentication is not available on this installation');
    const current = await this.users.passwordHashFor(this.pool, userId);
    if (!current || !(await this.hasher.verify(current, password))) {
      throw invalid('The password is wrong', { password: 'wrong' });
    }
    const second = await this.totp.find(this.pool, userId);
    if (second?.enabledAt) throw conflict('Two-factor authentication is already on. Turn it off before enrolling again.');
    const ctx = await this.users.policyContext(this.pool, userId);
    const secret = newTotpSecret(this.config.totp.secretBytes);
    const expiresAt = new Date(Date.now() + this.config.totp.enrollmentTtlMinutes * MS_PER_MINUTE);
    await this.totp.setPending(this.pool, userId, this.secrets.seal(secret.base32), expiresAt);
    const uri = otpauthUri(this.config.totp.issuer, ctx?.email ?? userId, secret.base32, this.config.totp);
    return {
      secret: secret.base32,
      otpauthUri: uri,
      qrModules: qrModules(uri),
      expiresInSeconds: this.config.totp.enrollmentTtlMinutes * SECONDS_PER_MINUTE,
    };
  }

  /**
   * Finishes enrollment with a code from the pending secret, and issues the recovery codes. The
   * plain codes are returned here and nowhere else; only their hashes are kept.
   */
  async confirmTotpEnrollment(userId: string, code: string): Promise<{ recoveryCodes: string[] }> {
    return withTransaction(this.pool, async (tx) => {
      const second = await this.totp.find(tx, userId);
      if (!second?.pendingSecretSealed || !second.pendingExpiresAt || second.pendingExpiresAt < new Date()) {
        throw invalid('The enrollment has expired. Start again.', { code: 'enrollment_expired' });
      }
      if (second.enabledAt) throw conflict('Two-factor authentication is already on.');
      const secret = this.secrets.open(second.pendingSecretSealed);
      const bytes = secret ? base32Decode(secret) : null;
      const counter = bytes ? verifyTotp(bytes, code, this.config.totp) : null;
      if (counter === null) throw invalid('The code is wrong', { code: 'wrong' });
      await this.totp.confirm(tx, userId, counter);
      const recoveryCodes = await this.issueRecoveryCodes(tx, userId);
      await this.audit.append(tx, {
        actorId: userId, entity: 'user', entityId: userId, action: 'enable_totp',
        before: null, after: { recoveryCodes: recoveryCodes.length },
      });
      return { recoveryCodes };
    });
  }

  private async issueRecoveryCodes(tx: pg.PoolClient, userId: string): Promise<string[]> {
    const codes = Array.from({ length: this.config.totp.recoveryCodeCount }, () => newRecoveryCode());
    await this.totp.replaceRecoveryCodes(
      tx,
      userId,
      codes.map((c) => this.refreshCodec.digest(normalizeRecoveryCode(c))),
    );
    return codes;
  }

  /** The password and a live code, checked together. Shared by turning 2FA off and new recovery codes. */
  private async provePasswordAndCode(
    tx: pg.PoolClient,
    userId: string,
    password: string,
    code: string,
  ): Promise<TotpRecord> {
    const second = await this.totp.find(tx, userId);
    if (!second?.enabledAt) throw conflict('Two-factor authentication is not on for this account');
    const current = await this.users.passwordHashFor(tx, userId);
    if (!current || !(await this.hasher.verify(current, password))) {
      throw invalid('The password is wrong', { password: 'wrong' });
    }
    if (!(await this.spendCode(tx, userId, second, code))) throw invalid('The code is wrong', { code: 'wrong' });
    return second;
  }

  /**
   * Turns the second factor off. It takes the password and a live code (or a recovery code), and
   * every other session ends: if the authenticator was lost or taken, those sessions are suspect.
   */
  async disableTotp(userId: string, password: string, code: string, currentRefreshToken: string | null): Promise<void> {
    const currentFamily = await this.familyOf(currentRefreshToken);
    await withTransaction(this.pool, async (tx) => {
      await this.provePasswordAndCode(tx, userId, password, code);
      await this.totp.clear(tx, userId);
      await this.refreshTokens.revokeAllForUser(tx, userId, currentFamily);
      await this.audit.append(tx, {
        actorId: userId, entity: 'user', entityId: userId, action: 'disable_totp',
        before: { enabled: true }, after: { enabled: false, sessionsEnded: 'all_others' },
      });
    });
  }

  /** A fresh set of recovery codes, shown once. The old set stops working in the same write. */
  async regenerateRecoveryCodes(userId: string, password: string, code: string): Promise<{ recoveryCodes: string[] }> {
    return withTransaction(this.pool, async (tx) => {
      await this.provePasswordAndCode(tx, userId, password, code);
      const recoveryCodes = await this.issueRecoveryCodes(tx, userId);
      await this.audit.append(tx, {
        actorId: userId, entity: 'user', entityId: userId, action: 'regenerate_recovery_codes',
        before: null, after: { recoveryCodes: recoveryCodes.length },
      });
      return { recoveryCodes };
    });
  }

  /**
   * Administrator clears someone's second factor after a lost phone. The same fences as a
   * password reset: never your own account, never a top approver, only inside your scope, and
   * every session of the account ends. The password is untouched; the person enrolls again.
   */
  async adminResetTwoFactor(p: Principal, userId: string): Promise<{ wasEnabled: boolean }> {
    if (!can(p, 'security.resetTwoFactor')) throw forbidden('Resetting two-factor authentication is not allowed for this account');
    if (userId === p.id) throw forbidden('Use the account security screen for your own account');
    await assertUserInScope(this.pool, p, userId);
    const top = await this.pool.query(`SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.top_approver AND r.active`, [userId]);
    if (top.rows.length) throw forbidden('Top approver two-factor authentication cannot be reset here');
    return withTransaction(this.pool, async (tx) => {
      const second = await this.totp.find(tx, userId);
      const wasEnabled = Boolean(second?.enabledAt);
      await this.totp.clear(tx, userId);
      await this.refreshTokens.revokeAllForUser(tx, userId, null);
      await this.audit.append(tx, {
        actorId: p.id, entity: 'user', entityId: userId, action: 'admin_reset_totp',
        before: { enabled: wasEnabled }, after: { enabled: false, sessionsEnded: 'all' },
      });
      return { wasEnabled };
    });
  }

  private loginScopes(email: string, address: string): Array<{ key: string; max: number; clearOnSuccess: boolean }> {
    const digest = (scope: string) => this.refreshCodec.digest(scope);
    return [
      { key: digest(`pair|${email}|${address}`), max: this.config.loginMaxFailures, clearOnSuccess: true },
      { key: digest(`account|${email}`), max: this.config.loginAccountMaxFailures, clearOnSuccess: true },
      { key: digest(`address|${address}`), max: this.config.loginIpMaxFailures, clearOnSuccess: false },
    ];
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
  }

  /**
   * A token rotated a moment ago may be presented again by another tab or app that refreshed at the same time. That is
   * allowed inside the grace window, but only while the sign-in still has a live token: a logout or a reuse ends the family.
   */
  private async inReuseGrace(tx: pg.PoolClient, revokedAt: Date, familyId: string): Promise<boolean> {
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

  private async issue(userId: string, familyId: string, db: pg.Pool | pg.PoolClient = this.pool): Promise<TokenPair> {
    const refreshToken = this.refreshCodec.generate();
    const access = await this.tokens.signAccess(userId);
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
  }
}
