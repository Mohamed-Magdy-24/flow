import type pg from 'pg';
import { conflict, forbidden, invalid, unauthorized } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { Principal } from '../../domain/authorization.js';
import { randomBytes, randomUUID } from 'node:crypto';
import { can } from '../../domain/capabilities.js';
import { assertUserInScope } from '../user-scope.js';
import { passwordProblems } from '../../domain/password-policy.js';
import { newRecoveryCode, normalizeRecoveryCode } from '../../domain/totp.js';
import { AuthService } from './auth-service.js';

export const __AuthService_changePassword: AuthService['changePassword'] = async function(this: AuthService, userId: string, currentPassword: string, newPassword: string) {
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
  };

export const __AuthService_adminResetPassword: AuthService['adminResetPassword'] = async function(this: AuthService, p: Principal, userId: string) {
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
      // The person whose account it is hears about it in the app, even if they muted everything:
      // a password that changes without their knowledge is how an account is taken over quietly.
      await this.notifications.insertMany(
        tx,
        [{ userId, documentId: null, event: 'security_password_reset', payload: { actorId: p.id } }],
        { ignoreMutes: true },
      );
    });
    return { temporaryPassword: temp };
  };

export const __AuthService_provePasswordAndCode: AuthService['provePasswordAndCode'] = async function(this: AuthService, tx: pg.PoolClient, userId: string, password: string, code: string) {
    const second = await this.totp.find(tx, userId);
    if (!second?.enabledAt) throw conflict('Two-factor authentication is not on for this account');
    const current = await this.users.passwordHashFor(tx, userId);
    if (!current || !(await this.hasher.verify(current, password))) {
      throw invalid('The password is wrong', { password: 'wrong' });
    }
    if (!(await this.spendCode(tx, userId, second, code))) throw invalid('The code is wrong', { code: 'wrong' });
    return second;
  };

export const __AuthService_disableTotp: AuthService['disableTotp'] = async function(this: AuthService, userId: string, password: string, code: string, currentRefreshToken: string | null) {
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
  };

export const __AuthService_regenerateRecoveryCodes: AuthService['regenerateRecoveryCodes'] = async function(this: AuthService, userId: string, password: string, code: string) {
    return withTransaction(this.pool, async (tx) => {
      await this.provePasswordAndCode(tx, userId, password, code);
      const recoveryCodes = await this.issueRecoveryCodes(tx, userId);
      await this.audit.append(tx, {
        actorId: userId, entity: 'user', entityId: userId, action: 'regenerate_recovery_codes',
        before: null, after: { recoveryCodes: recoveryCodes.length },
      });
      return { recoveryCodes };
    });
  };

export const __AuthService_totpStatus: AuthService['totpStatus'] = async function(this: AuthService, userId: string) {
    const second = await this.totp.find(this.pool, userId);
    return {
      enabled: Boolean(second?.enabledAt),
      enabledAt: second?.enabledAt?.toISOString() ?? null,
      recoveryCodesLeft: second?.enabledAt ? await this.totp.recoveryCodesLeft(this.pool, userId) : 0,
      enrollmentPending: Boolean(second?.pendingSecretSealed && second.pendingExpiresAt && second.pendingExpiresAt > new Date()),
    };
  };

export const __AuthService_issueRecoveryCodes: AuthService['issueRecoveryCodes'] = async function(this: AuthService, tx: pg.PoolClient, userId: string) {
    const codes = Array.from({ length: this.config.totp.recoveryCodeCount }, () => newRecoveryCode());
    await this.totp.replaceRecoveryCodes(
      tx,
      userId,
      codes.map((c) => this.refreshCodec.digest(normalizeRecoveryCode(c))),
    );
    return codes;
  };

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export type LoginOutcome =
  | { kind: 'session'; pair: TokenPair }
  | { kind: 'two_factor'; challengeToken: string; expiresIn: number };
