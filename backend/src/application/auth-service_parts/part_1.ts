import type pg from 'pg';
import { conflict, forbidden, invalid, unauthorized } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { Principal } from '../../domain/authorization.js';
import { randomUUID } from 'node:crypto';
import { can } from '../../domain/capabilities.js';
import { assertUserInScope } from '../user-scope.js';
import { normalizeEmail } from '../../domain/identity-text.js';
import { MS_PER_DAY, MS_PER_MINUTE, MS_PER_SECOND, SECONDS_PER_MINUTE } from '../../shared/constants.js';
import type { TotpRecord } from '../../infrastructure/repositories/totp-repository.js';
import { base32Decode, isRecoveryCodeShape, newTotpSecret, normalizeRecoveryCode, otpauthUri, qrModules, verifyTotp } from '../../domain/totp.js';
import { AuthService } from './part_0.js';
import type { TokenPair } from './part_2.js';

const __proto_AuthService_login: AuthService['login'] = async function(this: AuthService, email: string, password: string, clientAddress: string) {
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
  };
try { AuthService.prototype.login = __proto_AuthService_login; } catch { queueMicrotask(() => { AuthService.prototype.login = __proto_AuthService_login; }); }

const __proto_AuthService_refresh: AuthService['refresh'] = async function(this: AuthService, refreshToken: string) {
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
try { AuthService.prototype.refresh = __proto_AuthService_refresh; } catch { queueMicrotask(() => { AuthService.prototype.refresh = __proto_AuthService_refresh; }); }

const __proto_AuthService_beginTotpEnrollment: AuthService['beginTotpEnrollment'] = async function(this: AuthService, userId: string, password: string) {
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
  };
try { AuthService.prototype.beginTotpEnrollment = __proto_AuthService_beginTotpEnrollment; } catch { queueMicrotask(() => { AuthService.prototype.beginTotpEnrollment = __proto_AuthService_beginTotpEnrollment; }); }

const __proto_AuthService_spendCode: AuthService['spendCode'] = async function(this: AuthService, tx: pg.PoolClient, userId: string, second: TotpRecord, code: string) {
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
  };
try { AuthService.prototype.spendCode = __proto_AuthService_spendCode; } catch { queueMicrotask(() => { AuthService.prototype.spendCode = __proto_AuthService_spendCode; }); }

const __proto_AuthService_confirmTotpEnrollment: AuthService['confirmTotpEnrollment'] = async function(this: AuthService, userId: string, code: string) {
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
  };
try { AuthService.prototype.confirmTotpEnrollment = __proto_AuthService_confirmTotpEnrollment; } catch { queueMicrotask(() => { AuthService.prototype.confirmTotpEnrollment = __proto_AuthService_confirmTotpEnrollment; }); }

const __proto_AuthService_adminResetTwoFactor: AuthService['adminResetTwoFactor'] = async function(this: AuthService, p: Principal, userId: string) {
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
  };
try { AuthService.prototype.adminResetTwoFactor = __proto_AuthService_adminResetTwoFactor; } catch { queueMicrotask(() => { AuthService.prototype.adminResetTwoFactor = __proto_AuthService_adminResetTwoFactor; }); }

const __proto_AuthService_issue: AuthService['issue'] = async function(this: AuthService, userId: string, familyId: string, db: pg.Pool | pg.PoolClient = this.pool) {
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
  };
try { AuthService.prototype.issue = __proto_AuthService_issue; } catch { queueMicrotask(() => { AuthService.prototype.issue = __proto_AuthService_issue; }); }
