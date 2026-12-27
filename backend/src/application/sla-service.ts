import type pg from 'pg';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { DocumentReadService } from './document-read-service.js';
import { managerLevels, transferStage, type OpenStep } from './sla-escalation.js';

export interface SlaThresholds {
  remindAfterHours: number;
  escalateAfterHours: number;
}

export interface SlaResult {
  reminded: number;
  /** Papers whose manager was told at the reminder threshold (#13, 24h by default). */
  managerNotified: number;
  escalated: number;
  /** Papers handed to a deputy or manager at the escalation threshold (#13, 48h by default). */
  transferred: number;
}

type AlertKind = 'reminder' | 'manager' | 'escalation' | 'transfer';

/**
 * Waiting-time follow-up and time escalation (#13). A document that sits at
 * one step longer than the reminder threshold (24h by default) reminds the
 * people who can act and tells their manager; past the escalation threshold
 * (48h by default) it also alerts the CFO and GM and transfers the stage to
 * an active deputy (#14) or to that manager. The transfer is a delegation
 * scoped to this one paper, so the manager gains no authority over any other
 * paper, and the stage is assigned to them by name so the original holders
 * no longer decide it. Each (step instance, kind) is sent once, tracked in
 * step_alerts, so a sweep can run as often as needed; a manager notice or
 * transfer with nobody to send it to is not consumed, so a later sweep can
 * still make it when a manager exists.
 */
export class SlaService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly documents: DocumentReadService,
    private readonly users: UserRepository,
    private readonly notifications: NotificationRepository,
    private readonly audit: AuditRepository,
  ) {}

  async sweep(t: SlaThresholds): Promise<SlaResult> {
    const open = await this.pool.query<OpenStep>(
      `SELECT si.document_id, si.step_no, si.revision, EXTRACT(EPOCH FROM (now() - si.assigned_at)) / 3600 AS hours
       FROM step_instances si JOIN documents d ON d.id = si.document_id
       WHERE si.decided_at IS NULL AND d.status = 'IN_REVIEW' AND d.current_step = si.step_no AND d.revision = si.revision
         AND si.assigned_at <= now() - ($1::float8 * interval '1 hour')`,
      [t.remindAfterHours],
    );
    const result: SlaResult = { reminded: 0, managerNotified: 0, escalated: 0, transferred: 0 };
    for (const row of open.rows) {
      const hours = Math.floor(Number(row.hours));
      const kinds: AlertKind[] = ['reminder', 'manager'];
      if (hours >= t.escalateAfterHours) kinds.push('escalation', 'transfer');
      for (const kind of kinds) {
        const sent = await withTransaction(this.pool, async (tx) => this.sendOnce(tx, row, kind, hours, t));
        if (!sent) continue;
        if (kind === 'reminder') result.reminded += 1;
        else if (kind === 'manager') result.managerNotified += 1;
        else if (kind === 'escalation') result.escalated += 1;
        else result.transferred += 1;
      }
    }
    return result;
  }

  /** One alert kind for one open step, at most once; false when already sent or nobody to send it to. */
  private async sendOnce(
    tx: pg.PoolClient,
    row: OpenStep,
    kind: AlertKind,
    hours: number,
    t: SlaThresholds,
  ): Promise<boolean> {
    const info = await this.documents.currentStepHolderIds(tx, row.document_id);
    if (!info) return false;
    const payload = { typeCode: info.typeCode, step: row.step_no, hours };
    const levels = kind === 'manager' || kind === 'transfer'
      ? await managerLevels(this.users, tx, row, info.doc.siteId, info.doc.creatorId, info.holderIds)
      : [];
    const managers = levels.flat();

    if (kind === 'transfer') {
      return transferStage({ notifications: this.notifications, audit: this.audit }, tx, row, hours, t.escalateAfterHours, info, managers);
    }

    let recipients = info.holderIds;
    if (kind === 'manager') {
      // The nearest manager level only: senior escalation is the 48h step.
      if (levels.length === 0) return false;
      recipients = levels[0]!;
    } else if (kind === 'escalation') {
      const senior = await this.users.listTopApprovers(tx);
      recipients = [...new Set([...recipients, ...senior])];
    }
    if (recipients.length === 0) return false;
    const ins = await tx.query(
      `INSERT INTO step_alerts (document_id, step_no, revision, kind) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
      [row.document_id, row.step_no, row.revision, kind],
    );
    if (ins.rowCount === 0) return false;
    await this.notifications.insertMany(
      tx,
      recipients.map((userId) => ({
        userId,
        documentId: info.doc.id,
        event: kind === 'reminder' ? 'step_reminder' : 'step_escalated',
        payload: kind === 'manager' ? { ...payload, level: 'manager' } : payload,
      })),
    );
    await this.audit.append(tx, {
      actorId: null,
      entity: 'document',
      entityId: info.doc.id,
      action: kind === 'reminder' ? 'remind' : 'escalate',
      before: null,
      after: { step: row.step_no, hours, recipients: recipients.length, ...(kind === 'manager' ? { level: 'manager' } : {}) },
    });
    return true;
  }
}
