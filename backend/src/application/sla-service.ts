import { ROLE } from '../domain/roles.js';
import type pg from 'pg';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { DocumentReadService } from './document-read-service.js';

export interface SlaThresholds {
  remindAfterHours: number;
  escalateAfterHours: number;
}

export interface SlaResult {
  reminded: number;
  escalated: number;
}

/**
 * Waiting-time follow-up. A document that sits at one step longer than the
 * reminder threshold reminds the people who can act; past the escalation
 * threshold it also alerts the CFO and GM. Each (step instance, kind) is sent
 * once, tracked in step_alerts, so a sweep can run as often as needed.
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
    const open = await this.pool.query<{ document_id: string; step_no: number; revision: number; hours: string }>(
      `SELECT si.document_id, si.step_no, si.revision, EXTRACT(EPOCH FROM (now() - si.assigned_at)) / 3600 AS hours
       FROM step_instances si JOIN documents d ON d.id = si.document_id
       WHERE si.decided_at IS NULL AND d.status = 'IN_REVIEW' AND d.current_step = si.step_no AND d.revision = si.revision
         AND si.assigned_at <= now() - ($1::float8 * interval '1 hour')`,
      [t.remindAfterHours],
    );
    const result: SlaResult = { reminded: 0, escalated: 0 };
    for (const row of open.rows) {
      const hours = Math.floor(Number(row.hours));
      const kinds: ('reminder' | 'escalation')[] = ['reminder'];
      if (hours >= t.escalateAfterHours) kinds.push('escalation');
      for (const kind of kinds) {
        const sent = await withTransaction(this.pool, async (tx) => {
          const ins = await tx.query(
            `INSERT INTO step_alerts (document_id, step_no, revision, kind) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
            [row.document_id, row.step_no, row.revision, kind],
          );
          if (ins.rowCount === 0) return false;
          const info = await this.documents.currentStepHolderIds(tx, row.document_id);
          if (!info) return false;
          const payload = { typeCode: info.typeCode, step: row.step_no, hours };
          let recipients = info.holderIds;
          if (kind === 'escalation') {
            const senior = [...(await this.users.listByRoleAtSite(tx, ROLE.CFO, info.doc.siteId)), ...(await this.users.listByRoleAtSite(tx, ROLE.GM, info.doc.siteId))];
            recipients = [...new Set([...recipients, ...senior])];
          }
          await this.notifications.insertMany(
            tx,
            recipients.map((userId) => ({ userId, documentId: info.doc.id, event: kind === 'reminder' ? 'step_reminder' : 'step_escalated', payload })),
          );
          await this.audit.append(tx, { actorId: null, entity: 'document', entityId: info.doc.id, action: kind === 'reminder' ? 'remind' : 'escalate', before: null, after: { step: row.step_no, hours, recipients: recipients.length } });
          return true;
        });
        if (sent) result[kind === 'reminder' ? 'reminded' : 'escalated'] += 1;
      }
    }
    return result;
  }
}
