import { forbidden, invalid, unauthorized } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { Principal } from '../../domain/authorization.js';
import { randomBytes, randomUUID } from 'node:crypto';
import { can } from '../../domain/capabilities.js';
import { assertUserInScope } from '../user-scope.js';
import { passwordProblems } from '../../domain/password-policy.js';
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

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export type LoginOutcome =
  | { kind: 'session'; pair: TokenPair }
  | { kind: 'pin'; challengeToken: string; expiresIn: number };
