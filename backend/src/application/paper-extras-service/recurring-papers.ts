import { forbidden, notFound } from '../../shared/errors.js';
import type { Principal } from '../../domain/authorization.js';
import { advanceRecurringRun, nextRecurringRun, type RecurringCadence } from '../../domain/recurring-paper.js';
import type { PaperExtrasService } from './paper-extras-service.js';

export const __PaperExtrasService_listRecurring: PaperExtrasService['listRecurring'] = async function(this: PaperExtrasService, p: Principal) {
    const r = await this.pool.query(
      `SELECT r.id, r.summary, r.amount, r.currency, r.cadence, r.active, r.next_run_at, r.last_run_at,
              r.last_document_id, r.site_id, t.code AS type_code, t.name_en, t.name_ar
         FROM recurring_papers r JOIN document_types t ON t.id = r.doc_type_id
        WHERE r.owner_id = $1 ORDER BY r.next_run_at`,
      [p.id],
    );
    return r.rows.map((x) => ({
      id: x.id as string, summary: x.summary as string,
      amount: x.amount === null ? null : String(x.amount), currency: x.currency as string | null,
      cadence: x.cadence as RecurringCadence, active: x.active as boolean,
      nextRunAt: (x.next_run_at as Date).toISOString(),
      lastRunAt: x.last_run_at ? (x.last_run_at as Date).toISOString() : null,
      lastDocumentId: x.last_document_id as string | null, siteId: x.site_id as string,
      typeCode: x.type_code as string, typeNameEn: x.name_en as string, typeNameAr: x.name_ar as string,
    }));
};

/** Recurring from an existing paper: the copy carries its type, factory, summary, amount, fields. */
  export const __PaperExtrasService_createRecurring: PaperExtrasService['createRecurring'] = async function(this: PaperExtrasService, p: Principal, documentId: string, cadence: RecurringCadence, now = new Date()) {
    const detail = await this.documents.detail(p, documentId);
    const next = nextRecurringRun(now, cadence);
    const r = await this.pool.query(
      `INSERT INTO recurring_papers (owner_id, doc_type_id, site_id, summary, amount, currency, payload, cadence, next_run_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [p.id, detail.docTypeId, detail.siteId, detail.summary,
       detail.amount ?? null, detail.currency, JSON.stringify(detail.payload ?? {}), cadence, next],
    );
    await this.audit.append(this.pool, {
      actorId: p.id, entity: 'document', entityId: documentId, action: 'recurring_created',
      before: null, after: { recurringId: r.rows[0].id as string, cadence, nextRunAt: next.toISOString() },
    });
    return { id: r.rows[0].id as string, cadence, nextRunAt: next.toISOString() };
};

export const __PaperExtrasService_setRecurringActive: PaperExtrasService['setRecurringActive'] = async function(this: PaperExtrasService, p: Principal, id: string, active: boolean) {
    const r = await this.pool.query(
      'UPDATE recurring_papers SET active = $3, updated_at = now() WHERE id = $1 AND owner_id = $2 RETURNING id',
      [id, p.id, active],
    );
    if (r.rowCount === 0) throw notFound('Recurring paper not found');
    return { id, active };
};

export const __PaperExtrasService_deleteRecurring: PaperExtrasService['deleteRecurring'] = async function(this: PaperExtrasService, p: Principal, id: string) {
    const r = await this.pool.query('DELETE FROM recurring_papers WHERE id = $1 AND owner_id = $2', [id, p.id]);
    if (r.rowCount === 0) throw notFound('Recurring paper not found');
    return { id, deleted: true };
};

/**
   * The sweep: every due recurring paper raises one fresh draft for its owner (through the same
   * createDraft a person uses, so creator-role and field rules still decide), the owner is told,
   * and the slot advances past any missed cadences. A rule whose owner may no longer create that
   * type is paused and reported, never retried every tick.
   */
  export const __PaperExtrasService_sweepRecurring: PaperExtrasService['sweepRecurring'] = async function(this: PaperExtrasService, now = new Date()): Promise<{ created: number; paused: number }> {
    const due = await this.pool.query(
      `SELECT r.*, t.code AS type_code FROM recurring_papers r
         JOIN document_types t ON t.id = r.doc_type_id
        WHERE r.active AND r.next_run_at <= $1 ORDER BY r.next_run_at LIMIT 100`,
      [now],
    );
    let created = 0;
    let paused = 0;
    for (const row of due.rows) {
      const owner = await this.users.loadPrincipal(this.pool, row.owner_id as string);
      try {
        if (!owner) throw forbidden('The owner account is gone');
        const draft = await this.lifecycle.createDraft(owner, {
          typeCode: row.type_code as string, siteId: row.site_id as string,
          summary: row.summary as string,
          amount: row.amount === null ? null : String(row.amount),
          currency: row.currency as string | null,
          payload: (row.payload ?? {}) as { [key: string]: unknown },
        });
        await this.pool.query(
          `UPDATE recurring_papers SET last_run_at = $2, last_document_id = $3, next_run_at = $4, updated_at = now()
            WHERE id = $1`,
          [row.id, now, draft.id, advanceRecurringRun(row.next_run_at as Date, row.cadence as RecurringCadence, now)],
        );
        await this.notifications.insertMany(this.pool, [{
          userId: row.owner_id as string, documentId: draft.id, event: 'recurring_paper_created',
          payload: { typeCode: row.type_code as string, summary: row.summary as string },
        }]);
        created += 1;
      } catch {
        await this.pool.query('UPDATE recurring_papers SET active = false, updated_at = now() WHERE id = $1', [row.id]);
        paused += 1;
      }
    }
    return { created, paused };
};

