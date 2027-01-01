import type pg from 'pg';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { resolveScopeSiteIds, siteScope, type Principal } from '../domain/authorization.js';
import { can } from '../domain/capabilities.js';
import { assertUserInScope } from './user-scope.js';
import type { DelegationRepository, DelegationRow } from '../infrastructure/repositories/delegation-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';

export class DelegationService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly delegations: DelegationRepository,
    private readonly users: UserRepository,
    private readonly notifications: NotificationRepository,
    private readonly audit: AuditRepository,
  ) {}

  async list(p: Principal): Promise<DelegationRow[]> {
    const rows = await this.delegations.listFor(this.pool, p.id, can(p, 'admin.delegations'));
    if (!can(p, 'admin.delegations')) return rows;
    const resolved = await resolveScopeSiteIds(this.pool, siteScope(p));
    if (resolved === null) return rows;
    // Someone who manages delegations but sees only some factories gets only the delegations of those factories.
    const ids = [...new Set(rows.flatMap((d) => [d.delegatorId, d.delegateId]))];
    const own = await this.pool.query(`SELECT u.id AS user_id FROM users u LEFT JOIN departments d ON d.id = u.department_id
       WHERE u.id = ANY($1::uuid[]) AND (d.site_id = ANY($2::uuid[]) OR EXISTS (SELECT 1 FROM user_sites s WHERE s.user_id = u.id AND s.site_id = ANY($2::uuid[])))`, [ids, resolved]);
    const inScope = new Set<string>(own.rows.map((r) => r.user_id as string));
    return rows.filter((d) => d.delegatorId === p.id || d.delegateId === p.id || inScope.has(d.delegatorId));
  }

  async create(
    p: Principal,
    input: { delegatorId?: string | undefined; delegateId: string; startsAt: Date; endsAt: Date; docTypeIds?: string[] | undefined },
  ): Promise<DelegationRow> {
    const delegatorId = input.delegatorId ?? p.id;
    if (delegatorId !== p.id && !can(p, 'admin.delegations')) {
      throw forbidden('Only Accounts Admin or CFO can delegate for someone else');
    }
    if (delegatorId === input.delegateId) throw invalid('Delegator and delegate must differ', { delegateId: 'same' });
    if (!(input.endsAt > input.startsAt)) throw invalid('End must be after start', { endsAt: 'order' });
    return withTransaction(this.pool, async (tx) => {
      const delegator = await this.users.loadPrincipal(tx, delegatorId);
      const delegate = await this.users.loadPrincipal(tx, input.delegateId);
      if (!delegator || !delegate) throw notFound('User not found');
      await assertUserInScope(tx, p, delegatorId);
      // Authority never crosses a factory: both people must belong to at least one common factory.
      const shared = delegator.siteIds.filter((id) => delegate.siteIds.includes(id));
      if (shared.length === 0) throw forbidden('The delegator and the delegate must belong to the same factory');
      const row = await this.delegations.create(tx, {
        delegatorId,
        delegateId: input.delegateId,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        docTypeIds: input.docTypeIds && input.docTypeIds.length > 0 ? [...new Set(input.docTypeIds)] : null,
        createdBy: p.id,
      });
      await this.notifications.insertMany(tx, [{ userId: input.delegateId, documentId: null, event: 'delegation_started', payload: { endsAt: input.endsAt.toISOString() } }]);
      await this.audit.append(tx, { actorId: p.id, entity: 'delegation', entityId: row.id, action: 'create', before: null, after: row, siteId: shared[0] ?? null });
      return row;
    });
  }

  /**
   * The delegate's answer, which is what puts a delegation in force (his section 32: "the other
   * approves, done"). Only the named delegate may answer, only while the row is pending, and only
   * inside its window: a pending delegation that reached its end date simply ends, and accepting it
   * later would revive a deputy nobody agreed to.
   */
  async answer(p: Principal, id: string, accept: boolean): Promise<DelegationRow> {
    return withTransaction(this.pool, async (tx) => {
      const row = await this.delegations.findById(tx, id);
      if (!row) throw notFound('Delegation not found');
      if (row.delegateId !== p.id) throw forbidden('Only the person a delegation names can answer it');
      if (row.acceptedAt || row.declinedAt) throw conflict('This delegation was already answered');
      if (row.endsAt.getTime() <= Date.now()) throw conflict('This delegation has ended');
      await this.delegations.answer(tx, id, accept);
      await this.notifications.insertMany(tx, [{
        userId: row.delegatorId, documentId: null,
        event: accept ? 'delegation_accepted' : 'delegation_declined',
        payload: { delegateName: row.delegateName, startsAt: row.startsAt.toISOString(), endsAt: row.endsAt.toISOString() },
      }]);
      await this.audit.append(tx, {
        actorId: p.id, entity: 'delegation', entityId: id, action: accept ? 'accept' : 'decline',
        before: { acceptedAt: null, declinedAt: null }, after: { acceptedAt: accept ? new Date().toISOString() : null, declinedAt: accept ? null : new Date().toISOString() },
      });
      return (await this.delegations.findById(tx, id))!;
    });
  }

  async remove(p: Principal, id: string): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const row = await this.delegations.findById(tx, id);
      if (!row) throw notFound('Delegation not found');
      if (row.delegatorId !== p.id && !can(p, 'admin.delegations')) throw forbidden('Not your delegation');
      await assertUserInScope(tx, p, row.delegatorId);
      const delegator = await this.users.loadPrincipal(tx, row.delegatorId);
      await this.delegations.remove(tx, id);
      await this.audit.append(tx, { actorId: p.id, entity: 'delegation', entityId: id, action: 'delete', before: row, after: null, siteId: delegator?.siteIds[0] ?? null });
    });
  }
}
