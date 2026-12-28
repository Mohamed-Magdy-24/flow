import { __PaperExtrasService_copyCycle as __delegate_PaperExtrasService_copyCycle } from './cycle-copy.js';
import { __PaperExtrasService_listRecurring as __delegate_PaperExtrasService_listRecurring, __PaperExtrasService_createRecurring as __delegate_PaperExtrasService_createRecurring, __PaperExtrasService_setRecurringActive as __delegate_PaperExtrasService_setRecurringActive, __PaperExtrasService_deleteRecurring as __delegate_PaperExtrasService_deleteRecurring, __PaperExtrasService_sweepRecurring as __delegate_PaperExtrasService_sweepRecurring } from './recurring-papers.js';
import type pg from 'pg';
import { conflict, forbidden, invalid } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { Principal } from '../../domain/authorization.js';
import { can } from '../../domain/capabilities.js';
import { amountInWords } from '../../domain/amount-words.js';
import { autobuildCycle, type AutobuildInput } from '../../domain/cycle-autobuild.js';
import type { RecurringCadence } from '../../domain/recurring-paper.js';
import { qrModules } from '../../domain/totp.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { NotificationRepository } from '../../infrastructure/repositories/notification-repository.js';
import type { UserRepository } from '../../infrastructure/repositories/user-repository.js';
import type { DocumentLifecycleService } from '../document-lifecycle-service.js';
import type { DocumentReadService } from '../document-read-service.js';

/**
 * The suggestions batch that sits beside a paper rather than inside its cycle: follow (#40),
 * amount in words + QR print data (#52/#53), recurring papers (#54), copy a cycle (#7) and
 * autobuild a cycle (#2). Visibility is never re-decided here: opening the paper through
 * DocumentReadService.detail is the gate for everything paper-scoped, so a follower or a QR
 * can never reach a paper its holder may not open, and a masked amount stays masked.
 */
export class PaperExtrasService {
  constructor(
    readonly pool: pg.Pool,
    readonly documents: DocumentReadService,
    readonly lifecycle: DocumentLifecycleService,
    readonly users: UserRepository,
    readonly notifications: NotificationRepository,
    readonly audit: AuditRepository,
  ) {}

  /** Follow state, amount in words and the QR a printed label carries, in one read. */
  async extras(p: Principal, documentId: string, origin: string) {
    const detail = await this.documents.detail(p, documentId);
    const follow = await this.pool.query<{ mine: boolean; total: number }>(
      `SELECT EXISTS (SELECT 1 FROM document_followers WHERE document_id = $1 AND user_id = $2) AS mine,
              (SELECT count(*)::int FROM document_followers WHERE document_id = $1) AS total`,
      [documentId, p.id],
    );
    const link = `${origin.replace(/\/$/, '')}/documents/${documentId}`;
    return {
      following: follow.rows[0]?.mine ?? false,
      followerCount: follow.rows[0]?.total ?? 0,
      amountWords: amountInWords(detail.amount ?? null, detail.currency),
      qr: { link, modules: qrModules(link), number: detail.number },
    };
  }

  async setFollow(p: Principal, documentId: string, follow: boolean) {
    await this.documents.detail(p, documentId);
    if (follow) {
      await this.pool.query(
        'INSERT INTO document_followers (document_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [documentId, p.id],
      );
    } else {
      await this.pool.query('DELETE FROM document_followers WHERE document_id = $1 AND user_id = $2', [documentId, p.id]);
    }
    const total = await this.pool.query<{ total: number }>(
      'SELECT count(*)::int AS total FROM document_followers WHERE document_id = $1', [documentId],
    );
    return { following: follow, followerCount: total.rows[0]?.total ?? 0 };
  }

  /**
   * Waiting reason (#22): the person holding the paper says why it waits
   * ("waiting for the supplier invoice"), or clears it with null. Authority
   * is the detail read's own approve action — the same holder/delegate/
   * quorum rule that decides the stage — never a second rule here.
   */
  async setWaitingReason(p: Principal, documentId: string, reason: string | null) {
    const detail = await this.documents.detail(p, documentId);
    if (!detail.actions.waitingReason || detail.currentStep === null) {
      throw forbidden('Only the person holding this paper can say why it waits');
    }
    const clean = reason?.trim() ? reason.trim() : null;
    if (clean && clean.length > 500) throw invalid('The waiting reason is too long', { reason: 'too_long' });
    return withTransaction(this.pool, async (tx) => {
      const r = await tx.query(
        `UPDATE step_instances
            SET waiting_reason = $4, waiting_reason_by = $5, waiting_reason_at = CASE WHEN $4::text IS NULL THEN NULL ELSE now() END
          WHERE id = (SELECT id FROM step_instances
                       WHERE document_id = $1 AND revision = $2 AND step_no = $3 AND decided_at IS NULL
                       ORDER BY assigned_at DESC LIMIT 1)
          RETURNING waiting_reason AS reason, waiting_reason_at AS at`,
        [documentId, detail.revision, detail.currentStep, clean, clean ? p.id : null],
      );
      if (!r.rows[0]) throw conflict('The paper moved; reload and retry');
      await this.audit.append(tx, {
        actorId: p.id, entity: 'document', entityId: documentId, action: 'waiting_reason',
        before: { reason: detail.waitingReason?.reason ?? null }, after: { reason: clean, step: detail.currentStep },
      });
      const row = r.rows[0];
      return { waitingReason: row.reason ? { reason: row.reason, byName: await this.users.fullName(tx, p.id), at: new Date(row.at).toISOString() } : null };
    });
  }

  /** Autobuild (#2): a generated canvas for the board to show and edit; saving stays the board's. */
  autobuild(p: Principal, input: AutobuildInput) {
    if (!can(p, 'admin.documentTypes')) throw forbidden('Only the CFO, the GM or the Administrator can build a cycle');
    try {
      return autobuildCycle(input);
    } catch {
      throw invalid('Autobuild needs at least one approver role', { roles: 'required' });
    }
  }

  copyCycle(p: Principal, workflowId: string, name?: string): Promise<{ id: string; code: string; name: string }> { return __delegate_PaperExtrasService_copyCycle.call(this, p, workflowId, name); }
  listRecurring(p: Principal): Promise<Array<{ id: string; summary: string; amount: string | null; currency: string | null; cadence: RecurringCadence; active: boolean; nextRunAt: string; lastRunAt: string | null; lastDocumentId: string | null; siteId: string; typeCode: string; typeNameEn: string; typeNameAr: string }>> { return __delegate_PaperExtrasService_listRecurring.call(this, p); }
  createRecurring(p: Principal, documentId: string, cadence: RecurringCadence, now?: Date): Promise<{ id: string; cadence: RecurringCadence; nextRunAt: string }> { return __delegate_PaperExtrasService_createRecurring.call(this, p, documentId, cadence, now); }
  setRecurringActive(p: Principal, id: string, active: boolean): Promise<{ id: string; active: boolean }> { return __delegate_PaperExtrasService_setRecurringActive.call(this, p, id, active); }
  deleteRecurring(p: Principal, id: string): Promise<{ id: string; deleted: boolean }> { return __delegate_PaperExtrasService_deleteRecurring.call(this, p, id); }
  sweepRecurring(now?: Date): Promise<{ created: number; paused: number }> { return __delegate_PaperExtrasService_sweepRecurring.call(this, now); }
}
