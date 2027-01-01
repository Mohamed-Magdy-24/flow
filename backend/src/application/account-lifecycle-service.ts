import type pg from 'pg';
import { conflict, forbidden, forbiddenBecause, notFound } from '../shared/errors.js';
import type { Principal } from '../domain/authorization.js';
import { assertUserInScope } from './user-scope.js';
import { can } from '../domain/capabilities.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { revokeConnectionsOwnedBy } from './integration-service.js';
import { AccountCore } from './account-core.js';
import type { PrivilegeChangeService } from './privilege-change-service.js';
import { requirePrivilege, type PendingPrivilegeOutcome } from './privilege-outcome.js';
import { AccountStatus, type AccountSetStatus } from '../domain/account-status.js';
import { gateAccountAccessChange } from './account-access-privilege.js';
import type { PasswordHasher } from './ports.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { RoleClaimRepository, SetupCodeRepository } from '../infrastructure/repositories/role-claim-repository.js';
import type { RefreshTokenRepository } from '../infrastructure/repositories/refresh-token-repository.js';

/** Account lifecycle: suspension, deletion (sessions end with both), and your own audit trail. */
export class AccountLifecycleService extends AccountCore {
  constructor(
    pool: pg.Pool, audit: AuditRepository, avatarMaxBytes: number, hasher: PasswordHasher,
    notifications: NotificationRepository, roleClaims: RoleClaimRepository, setupCodes: SetupCodeRepository,
    refreshTokens: RefreshTokenRepository,
    private readonly privilege?: PrivilegeChangeService,
  ) {
    super(pool, audit, avatarMaxBytes, hasher, notifications, roleClaims, setupCodes, refreshTokens);
  }

  /** Suspend (immediate) or reactivate (restores all access, so a checker decides). Not yourself, not CFO/GM. */
  async setStatus(p: Principal, userId: string, status: AccountSetStatus): Promise<PendingPrivilegeOutcome | null> {
    if (!can(p, 'users.suspend')) throw forbidden('Not allowed to suspend accounts');
    if (userId === p.id) throw forbiddenBecause('own_account', 'You cannot change your own status');
    if (status === AccountStatus.Active) {
      return gateAccountAccessChange(requirePrivilege(this.privilege), this.pool, p, userId,
        'reactivate', { userId, reactivate: true }, (tx) => this.applySetStatus(tx, p, userId, status));
    }
    await withTransaction(this.pool, (tx) => this.applySetStatus(tx, p, userId, status));
    return null;
  }

  /** The status change itself, inside the caller's transaction. */
  async applySetStatus(tx: pg.PoolClient, p: Principal, userId: string, status: AccountSetStatus): Promise<void> {
    if (!can(p, 'users.suspend')) throw forbidden('Not allowed to suspend accounts');
    if (userId === p.id) throw forbiddenBecause('own_account', 'You cannot change your own status');
    {
      const u = await tx.query('SELECT status FROM users WHERE id = $1', [userId]);
      if (!u.rows.length) throw notFound('User not found');
      await assertUserInScope(tx, p, userId);
      const top = await tx.query(`SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.top_approver AND r.active`, [userId]);
      if (top.rows.length) throw forbiddenBecause('top_role_protected', 'Top approver accounts cannot be suspended');
      await tx.query('UPDATE users SET status = $2 WHERE id = $1', [userId, status]);
      if (status === AccountStatus.Disabled) await this.refreshTokens.revokeAllForUser(tx, userId, null);
      // A suspended account's own connections stop with it, with the reason on them; the papers those
      // connections produced stay exactly where they are.
      const connections = status === AccountStatus.Disabled
        ? await revokeConnectionsOwnedBy(tx, userId, 'account_suspended', p.id)
        : { connections: 0, stoppedCalls: 0 };
      await this.audit.append(tx, { actorId: p.id, entity: 'user', entityId: userId, action: status === AccountStatus.Disabled ? 'suspend' : 'reactivate', before: { status: u.rows[0].status }, after: { status, ...connections } });
    }
  }

  /** Delete an account: the Administrator only. Frees its role claims, ends its sessions and hides it
      from every list; the row itself stays so documents and audit entries keep their author. */
  async deleteUser(p: Principal, userId: string): Promise<void> {
    if (!can(p, 'users.delete')) throw forbidden('Only the Administrator can delete accounts');
    if (userId === p.id) throw forbiddenBecause('own_account', 'You cannot delete your own account');
    await withTransaction(this.pool, async (tx) => {
      const u = await tx.query('SELECT status FROM users WHERE id = $1 FOR UPDATE', [userId]);
      if (!u.rows.length) throw notFound('User not found');
      if (u.rows[0].status === AccountStatus.Deleted) throw conflict('The account is already deleted');
      await this.roleClaims.release(tx, userId);
      await tx.query('DELETE FROM user_roles WHERE user_id = $1', [userId]);
      await tx.query('DELETE FROM user_sites WHERE user_id = $1', [userId]);
      await tx.query('DELETE FROM user_capabilities WHERE user_id = $1', [userId]);
      await tx.query('UPDATE departments SET manager_user_id = NULL WHERE manager_user_id = $1', [userId]);
      await this.refreshTokens.revokeAllForUser(tx, userId, null);
      // What the person connected stops here; what their connections produced belongs to the company
      // and stays, with the audit trail still naming whose connection it was.
      const connections = await revokeConnectionsOwnedBy(tx, userId, 'account_deleted', p.id);
      await tx.query(`UPDATE users SET status = 'deleted', updated_at = now() WHERE id = $1`, [userId]);
      await this.audit.append(tx, { actorId: p.id, entity: 'user', entityId: userId, action: 'delete', before: { status: u.rows[0].status }, after: { status: AccountStatus.Deleted, ...connections } });
    });
  }

  /** Your own audit trail. */
  async ownAudit(p: Principal, limit = 50): Promise<{ id: string; action: string; entity: string; entityId: string | null; at: string }[]> {
    if (!can(p, 'security.ownAudit')) throw forbidden('Not allowed');
    const r = await this.pool.query('SELECT seq AS id, action, entity, entity_id, at FROM audit_log WHERE actor_id = $1 ORDER BY at DESC LIMIT $2', [p.id, Math.min(limit, 200)]);
    return r.rows.map((x) => ({ id: String(x.id), action: x.action, entity: x.entity, entityId: x.entity_id ?? null, at: (x.at as Date).toISOString() }));
  }
}
