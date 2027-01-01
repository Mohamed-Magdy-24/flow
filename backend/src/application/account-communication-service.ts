import { forbidden, forbiddenBecause, notFound } from '../shared/errors.js';
import { siteScope, type Principal } from '../domain/authorization.js';
import { assertSitesInScope } from './user-scope.js';
import { can } from '../domain/capabilities.js';
import { RoleRepository } from '../infrastructure/repositories/role-repository.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { AccountCore } from './account-core.js';

/** Outbound account communication: factory announcements and delegation requests. */
export class AccountCommunicationService extends AccountCore {
  /**
   * An announcement to a location, several locations, departments, or — with an unrestricted site
   * scope — the whole company. His section 21: "the whole company or a specific department or all
   * departments, and a specific location or all locations". A location outside the sender's scope, or
   * a department in one, closes the form: the audience is never wider than what the sender may see.
   */
  async announce(p: Principal, input: {
    siteId?: string | undefined; siteIds?: string[] | undefined; departmentIds?: string[] | undefined;
    title: string; body: string;
  }): Promise<{ sent: number }> {
    const siteIds = [...new Set([...(input.siteIds ?? []), ...(input.siteId ? [input.siteId] : [])])];
    const departmentIds = [...new Set(input.departmentIds ?? [])];
    if (!siteIds.every((id) => can(p, 'communication.announce', id))) {
      throw forbiddenBecause('cannot_announce', 'Announcements are not allowed for your account');
    }
    if (siteIds.length > 0) assertSitesInScope(p, siteIds);
    if (siteIds.length === 0 && departmentIds.length === 0 && siteScope(p).kind !== 'all') throw forbidden('Choose a factory');
    return withTransaction(this.pool, async (tx) => {
      const me = (await tx.query('SELECT full_name FROM users WHERE id = $1', [p.id])).rows[0]?.full_name as string;
      if (departmentIds.length > 0) {
        const deps = await tx.query('SELECT id, site_id FROM departments WHERE id = ANY($1::uuid[])', [departmentIds]);
        if (deps.rows.length !== departmentIds.length) throw notFound('Unknown department');
        // A department belongs to a location; announcing to it must not reach past the sender's scope.
        assertSitesInScope(p, [...new Set(deps.rows.map((d) => d.site_id as string))]);
      }
      const r = await tx.query(
        `SELECT u.id FROM users u WHERE u.status = 'active' AND u.id <> $1
           AND (cardinality($2::uuid[]) = 0 OR EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = ANY($2::uuid[])))
           AND (cardinality($3::uuid[]) = 0 OR u.department_id = ANY($3::uuid[]))`,
        [p.id, siteIds, departmentIds],
      );
      await this.notifications.insertMany(tx, r.rows.map((x) => ({ userId: x.id as string, documentId: null, event: 'announcement', payload: { title: input.title, body: input.body, from: me } })));
      await this.audit.append(tx, { actorId: p.id, entity: 'announcement', entityId: p.id, action: 'announce', before: null, after: { siteIds, departmentIds, title: input.title, recipients: r.rows.length }, siteId: siteIds.length === 1 ? siteIds[0]! : null });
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
