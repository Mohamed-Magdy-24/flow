import { forbidden, forbiddenBecause } from '../shared/errors.js';
import { siteScope, type Principal } from '../domain/authorization.js';
import { assertSitesInScope } from './user-scope.js';
import { can } from '../domain/capabilities.js';
import { RoleRepository } from '../infrastructure/repositories/role-repository.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { AccountCore } from './account-core.js';

/** Outbound account communication: factory announcements and delegation requests. */
export class AccountCommunicationService extends AccountCore {
  /** Announcement to one factory (your own or one you can see) or, with an unrestricted site scope, everyone. A denied factory closes the everyone form. */
  async announce(p: Principal, input: { siteId?: string | undefined; title: string; body: string }): Promise<{ sent: number }> {
    if (!can(p, 'communication.announce', input.siteId)) throw forbiddenBecause('cannot_announce', 'Announcements are not allowed for your account');
    if (input.siteId) assertSitesInScope(p, [input.siteId]);
    else if (siteScope(p).kind !== 'all') throw forbidden('Choose a factory');
    return withTransaction(this.pool, async (tx) => {
      const me = (await tx.query('SELECT full_name FROM users WHERE id = $1', [p.id])).rows[0]?.full_name as string;
      const r = input.siteId
        ? await tx.query(`SELECT DISTINCT u.id FROM users u JOIN user_sites us ON us.user_id = u.id WHERE u.status = 'active' AND us.site_id = $1 AND u.id <> $2`, [input.siteId, p.id])
        : await tx.query(`SELECT id FROM users WHERE status = 'active' AND id <> $1`, [p.id]);
      await this.notifications.insertMany(tx, r.rows.map((x) => ({ userId: x.id as string, documentId: null, event: 'announcement', payload: { title: input.title, body: input.body, from: me } })));
      await this.audit.append(tx, { actorId: p.id, entity: 'announcement', entityId: p.id, action: 'announce', before: null, after: { siteId: input.siteId ?? null, title: input.title, recipients: r.rows.length }, siteId: input.siteId ?? null });
      return { sent: r.rows.length };
    });
  }

  /** Ask for a delegation: the people who can set one up are told. Creates nothing itself. */
  async requestDelegation(p: Principal, input: { delegateId?: string | undefined; note: string }): Promise<{ sent: number }> {
    if (!can(p, 'delegations.selfRequest')) throw forbidden('Requesting a delegation is not allowed for your account');
    const roles = await new RoleRepository().codesWithCapability(this.pool, 'admin.delegations');
    return withTransaction(this.pool, async (tx) => {
      const me = (await tx.query('SELECT full_name FROM users WHERE id = $1', [p.id])).rows[0]?.full_name as string;
      const r = await tx.query(
        `SELECT DISTINCT u.id FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles ro ON ro.id = ur.role_id
         WHERE u.status = 'active' AND u.id <> $2 AND ro.code = ANY($1)
           AND (ro.top_approver AND ro.active OR EXISTS (SELECT 1 FROM user_sites a JOIN user_sites b ON b.site_id = a.site_id WHERE a.user_id = u.id AND b.user_id = $2))`,
        [roles, p.id],
      );
      await this.notifications.insertMany(tx, r.rows.map((x) => ({ userId: x.id as string, documentId: null, event: 'delegation_requested', payload: { from: me, requesterId: p.id, delegateId: input.delegateId ?? null, note: input.note } })));
      await this.audit.append(tx, { actorId: p.id, entity: 'delegation', entityId: p.id, action: 'request', before: null, after: { delegateId: input.delegateId ?? null, recipients: r.rows.length } });
      return { sent: r.rows.length };
    });
  }
}
