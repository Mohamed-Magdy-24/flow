import { conflict, forbidden, invalid } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { runAsSystem } from '../../shared/tenant-context.js';
import type { Principal } from '../../domain/authorization.js';
import { can } from '../../domain/capabilities.js';
import { assertUserInScope } from '../user-scope.js';
import { pinProblem } from '../../domain/pin.js';
import { AuthService } from './auth-service.js';

/**
 * Setting, changing and resetting the PIN. The PIN is never chosen for the person: they type it
 * themselves, the same way they type their password, and the only thing that ever reaches the
 * database is the hash. Setting it needs the password, changing it needs the current PIN, and only
 * an administrator with the reset capability can clear somebody else's.
 */
export const __AuthService_setPin: AuthService['setPin'] = async function(this: AuthService, userId: string, password: string, pin: string) {
  const problem = pinProblem(pin);
  if (problem) throw invalid(problem, { pin: 'weak' });
  const current = await this.users.passwordHashFor(this.pool, userId);
  if (!current || !(await this.hasher.verify(current, password))) {
    throw invalid('The password is wrong. Type your current password to set a PIN.', { password: 'wrong' });
  }
  if (await this.pin.find(this.pool, userId)) {
    throw conflict('A PIN is already set for this account. Change it with your current PIN instead.');
  }
  await this.pin.set(this.pool, userId, await this.hasher.hash(pin));
  await this.audit.append(this.pool, {
    actorId: userId, entity: 'user', entityId: userId, action: 'set_pin', before: { enabled: false }, after: { enabled: true },
  });
  return { enabled: true };
};

export const __AuthService_changePin: AuthService['changePin'] = async function(this: AuthService, userId: string, currentPin: string, newPin: string) {
  const problem = pinProblem(newPin);
  if (problem) throw invalid(problem, { pin: 'weak' });
  const second = await this.pin.find(this.pool, userId);
  if (!second) throw conflict('No PIN is set for this account yet. Set one first.');
  if (!(await this.hasher.verify(second.pinHash, currentPin))) {
    throw invalid('The current PIN is wrong. Type the PIN you use to sign in.', { currentPin: 'wrong' });
  }
  await this.pin.set(this.pool, userId, await this.hasher.hash(newPin));
  await this.audit.append(this.pool, {
    actorId: userId, entity: 'user', entityId: userId, action: 'change_pin', before: null, after: { failedAttempts: 0 },
  });
  return { enabled: true };
};

export const __AuthService_pinStatus: AuthService['pinStatus'] = async function(this: AuthService, userId: string) {
  const second = await this.pin.find(this.pool, userId);
  return {
    enabled: Boolean(second),
    lockedUntil: second?.lockedUntil?.toISOString() ?? null,
  };
};

/** The lost-PIN path: an administrator clears it, the account falls back to the password alone. */
export const __AuthService_adminResetPin: AuthService['adminResetPin'] = async function(this: AuthService, p: Principal, userId: string) {
  if (!can(p, 'security.resetTwoFactor')) throw forbidden('Resetting a PIN is not allowed for this account');
  if (userId === p.id) throw forbidden('Use the account security screen for your own PIN');
  await assertUserInScope(this.pool, p, userId);
  const top = await this.pool.query(`SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.top_approver AND r.active`, [userId]);
  if (top.rows.length) throw forbidden('A top approver PIN cannot be reset here');
  // The record accessor answers only for the account itself or system (148); the fences above are
  // who may reset, so the read happens as the system.
  const second = await runAsSystem(() => this.pin.find(this.pool, userId));
  const wasEnabled = Boolean(second);
  // The accessor in 148 answers only for the account itself or the system, and this is an
  // administrator acting on somebody else, so the clear runs as the system after the fences above.
  return runAsSystem(() => withTransaction(this.pool, async (tx) => {
    await this.pin.clear(tx, userId);
    await this.refreshTokens.revokeAllForUser(tx, userId, null);
    await this.audit.append(tx, {
      actorId: p.id, entity: 'user', entityId: userId, action: 'admin_reset_pin',
      before: { enabled: wasEnabled }, after: { enabled: false, sessionsEnded: 'all' },
    });
    await this.notifications.insertMany(
      tx,
      [{ userId, documentId: null, event: 'security_two_factor_reset', payload: { actorId: p.id } }],
      { ignoreMutes: true },
    );
    return { wasEnabled };
  }));
};
