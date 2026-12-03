import type pg from 'pg';
import { forbidden, invalid, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { hasAnyRole, type Principal } from '../domain/authorization.js';
import { ROLE } from '../domain/roles.js';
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

  list(p: Principal): Promise<DelegationRow[]> {
    return this.delegations.listFor(this.pool, p.id, hasAnyRole(p, [ROLE.ACCOUNTS_ADMIN, ROLE.CFO, ROLE.SYSTEM_ADMIN]));
  }

  async create(
    p: Principal,
    input: { delegatorId?: string | undefined; delegateId: string; startsAt: Date; endsAt: Date; docTypeIds?: string[] | undefined },
  ): Promise<DelegationRow> {
    const delegatorId = input.delegatorId ?? p.id;
    if (delegatorId !== p.id && !hasAnyRole(p, [ROLE.ACCOUNTS_ADMIN, ROLE.CFO, ROLE.SYSTEM_ADMIN])) {
      throw forbidden('Only Accounts Admin or CFO can delegate for someone else');
    }
    if (delegatorId === input.delegateId) throw invalid('Delegator and delegate must differ', { delegateId: 'same' });
    if (!(input.endsAt > input.startsAt)) throw invalid('End must be after start', { endsAt: 'order' });
    return withTransaction(this.pool, async (tx) => {
      const delegator = await this.users.loadPrincipal(tx, delegatorId);
      const delegate = await this.users.loadPrincipal(tx, input.delegateId);
      if (!delegator || !delegate) throw notFound('User not found');
      const row = await this.delegations.create(tx, {
        delegatorId,
        delegateId: input.delegateId,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        docTypeIds: input.docTypeIds && input.docTypeIds.length > 0 ? [...new Set(input.docTypeIds)] : null,
        createdBy: p.id,
      });
      await this.notifications.insertMany(tx, [{ userId: input.delegateId, documentId: null, event: 'delegation_started', payload: { endsAt: input.endsAt.toISOString() } }]);
      await this.audit.append(tx, { actorId: p.id, entity: 'delegation', entityId: row.id, action: 'create', before: null, after: row });
      return row;
    });
  }

  async remove(p: Principal, id: string): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const row = await this.delegations.findById(tx, id);
      if (!row) throw notFound('Delegation not found');
      if (row.delegatorId !== p.id && !hasAnyRole(p, [ROLE.ACCOUNTS_ADMIN, ROLE.CFO, ROLE.SYSTEM_ADMIN])) throw forbidden('Not your delegation');
      await this.delegations.remove(tx, id);
      await this.audit.append(tx, { actorId: p.id, entity: 'delegation', entityId: id, action: 'delete', before: row, after: null });
    });
  }
}
