import type pg from 'pg';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { DeadlineRepository, OpenReturnDeadlineRow } from '../infrastructure/repositories/deadline-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import { ROLE } from '../domain/roles.js';
import { isDueSoon, isOverdue, type DeadlineWindow } from '../domain/deadline.js';

export interface DeadlineSweepResult {
  reminded: number;
  overdue: number;
}

/**
 * Follow-up on return deadlines. A paper that came back to its writer with a due date is reminded
 * once as the date approaches, and once more if it passes with the paper still in the writer's
 * hands. Each notice is claimed in deadline_alerts first, so the sweep can run as often as needed.
 *
 * Stage deadlines are not swept here: waiting time at a stage is already followed up by SlaService.
 */
export class DeadlineService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly deadlines: DeadlineRepository,
    private readonly users: UserRepository,
    private readonly notifications: NotificationRepository,
    private readonly audit: AuditRepository,
    private readonly window: DeadlineWindow,
  ) {}

  async sweep(now = new Date()): Promise<DeadlineSweepResult> {
    const result: DeadlineSweepResult = { reminded: 0, overdue: 0 };
    for (const row of await this.deadlines.openReturns(this.pool)) {
      const kind = isOverdue(row.dueAt, now) ? 'overdue' : isDueSoon(row.dueAt, now, this.window.remindHours) ? 'due_soon' : null;
      if (!kind) continue;
      const sent = await withTransaction(this.pool, async (tx) => {
        if (!(await this.deadlines.claimAlert(tx, row.id, kind))) return false;
        const recipients = await this.whoOwesThePaper(tx, row);
        if (recipients.length === 0) return false;
        const payload = { typeCode: row.typeCode, number: row.documentNumber, dueAt: row.dueAt.toISOString(), kind };
        await this.notifications.insertMany(
          tx,
          recipients.map((userId) => ({ userId, documentId: row.documentId, event: kind === 'overdue' ? 'resubmit_overdue' : 'resubmit_due_soon', payload })),
        );
        await this.audit.append(tx, {
          actorId: null,
          entity: 'document',
          entityId: row.documentId,
          action: kind === 'overdue' ? 'resubmit_overdue' : 'resubmit_reminder',
          before: null,
          after: { dueAt: row.dueAt.toISOString(), recipients: recipients.length },
        });
        return true;
      });
      if (sent) result[kind === 'overdue' ? 'overdue' : 'reminded'] += 1;
    }
    return result;
  }

  /** The writer, or the accounts admin who relays the paper to the writer, is the one who owes the fix. */
  private async whoOwesThePaper(tx: pg.PoolClient, row: OpenReturnDeadlineRow): Promise<string[]> {
    if (row.docStatus === 'RETURNED') return [row.creatorId];
    return this.users.listByRoleAtSite(tx, ROLE.ACCOUNTS_ADMIN, row.siteId);
  }
}
