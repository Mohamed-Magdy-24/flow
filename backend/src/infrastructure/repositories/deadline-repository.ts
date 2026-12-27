import type { Db } from '../db/pool.js';
import type { DeadlineKind, DeadlineOutcome } from '../../domain/deadline.js';

export interface DeadlineRow {
  id: string;
  documentId: string;
  revision: number;
  kind: DeadlineKind;
  stepNo: number | null;
  dueAt: Date;
  setAt: Date;
  closedAt: Date | null;
  outcome: DeadlineOutcome | null;
}

/** A return deadline whose paper is still waiting to be fixed, for the sweep that reminds and reports lateness. */
export interface OpenReturnDeadlineRow extends DeadlineRow {
  documentNumber: string | null;
  docStatus: string;
  siteId: string;
  creatorId: string;
  typeCode: string;
}

const COLUMNS = 'id, document_id, revision, kind, step_no, due_at, set_at, closed_at, outcome';

const map = (r: {[key: string]: unknown}): DeadlineRow => ({
  id: r.id as string,
  documentId: r.document_id as string,
  revision: r.revision as number,
  kind: r.kind as DeadlineKind,
  stepNo: (r.step_no as number | null) ?? null,
  dueAt: new Date(r.due_at as string),
  setAt: new Date(r.set_at as string),
  closedAt: r.closed_at ? new Date(r.closed_at as string) : null,
  outcome: (r.outcome as DeadlineOutcome | null) ?? null,
});

/** Every write a paper makes to its own deadlines. Deadlines are read-only to everyone else. */
export class DeadlineRepository {
  /** Opens a deadline unless one of that kind is already open for this paper revision. */
  async open(
    db: Db,
    p: { documentId: string; revision: number; kind: DeadlineKind; stepNo: number | null; dueAt: Date },
  ): Promise<DeadlineRow> {
    const inserted = await db.query<{[key: string]: unknown}>(
      `INSERT INTO document_deadlines (document_id, revision, kind, step_no, due_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT DO NOTHING
       RETURNING ${COLUMNS}`,
      [p.documentId, p.revision, p.kind, p.stepNo, p.dueAt],
    );
    if (inserted.rows[0]) return map(inserted.rows[0]);
    const existing = await db.query<{[key: string]: unknown}>(
      `SELECT ${COLUMNS} FROM document_deadlines
       WHERE document_id = $1 AND revision = $2 AND kind = $3 AND COALESCE(step_no, 0) = COALESCE($4, 0) AND closed_at IS NULL`,
      [p.documentId, p.revision, p.kind, p.stepNo],
    );
    return map(existing.rows[0]!);
  }

  /** Closes the return deadline of one revision: the writer sent the paper back, so that clock stops. */
  async closeReturn(db: Db, p: { documentId: string; revision: number; outcome: DeadlineOutcome }): Promise<boolean> {
    const r = await db.query(
      `UPDATE document_deadlines SET closed_at = now(), outcome = $3
       WHERE document_id = $1 AND revision = $2 AND kind = 'resubmit' AND closed_at IS NULL`,
      [p.documentId, p.revision, p.outcome],
    );
    return (r.rowCount ?? 0) > 0;
  }

  /** Closes the stage deadline a decision ended, so a stage never keeps a clock after it is decided. */
  async closeStep(db: Db, p: { documentId: string; revision: number; stepNo: number; outcome: DeadlineOutcome }): Promise<boolean> {
    const r = await db.query(
      `UPDATE document_deadlines SET closed_at = now(), outcome = $4
       WHERE document_id = $1 AND revision = $2 AND kind = 'step' AND step_no = $3 AND closed_at IS NULL`,
      [p.documentId, p.revision, p.stepNo, p.outcome],
    );
    return (r.rowCount ?? 0) > 0;
  }

  /** A paper that leaves the cycle owes nothing more: every open deadline on it stops applying. */
  async closeAllOpen(db: Db, documentId: string, outcome: DeadlineOutcome): Promise<number> {
    const r = await db.query(
      'UPDATE document_deadlines SET closed_at = now(), outcome = $2 WHERE document_id = $1 AND closed_at IS NULL',
      [documentId, outcome],
    );
    return r.rowCount ?? 0;
  }

  /** The deadline the paper stands under now: its return deadline while it is back with the writer, its stage deadline while it waits. */
  async current(db: Db, documentId: string): Promise<DeadlineRow | null> {
    const r = await db.query<{[key: string]: unknown}>(
      `SELECT ${COLUMNS} FROM document_deadlines
       WHERE document_id = $1 AND closed_at IS NULL
         AND revision = (SELECT revision FROM documents WHERE id = $1)
       ORDER BY CASE kind WHEN 'resubmit' THEN 0 ELSE 1 END, set_at DESC
       LIMIT 1`,
      [documentId],
    );
    return r.rows[0] ? map(r.rows[0]) : null;
  }

  /** Every deadline the paper ever carried, newest revision first, for its page and its audit trail. */
  async history(db: Db, documentId: string): Promise<DeadlineRow[]> {
    const r = await db.query<{[key: string]: unknown}>(
      `SELECT ${COLUMNS} FROM document_deadlines WHERE document_id = $1 ORDER BY revision DESC, set_at DESC`,
      [documentId],
    );
    return r.rows.map(map);
  }

  /**
   * Return deadlines still owed: the paper is back with its writer in the same revision the deadline
   * was set for. Stage deadlines are not swept here; waiting-time reminders for the people who can
   * act already come from the SLA sweep.
   */
  async openReturns(db: Db): Promise<OpenReturnDeadlineRow[]> {
    const r = await db.query<{[key: string]: unknown}>(
      `SELECT dd.id, dd.document_id, dd.revision, dd.kind, dd.step_no, dd.due_at, dd.set_at, dd.closed_at, dd.outcome,
              d.number AS document_number, d.status AS doc_status, d.site_id, d.creator_id, t.code AS type_code
       FROM document_deadlines dd
       JOIN documents d ON d.id = dd.document_id
       JOIN document_types t ON t.id = d.doc_type_id
       WHERE dd.closed_at IS NULL AND dd.kind = 'resubmit'
         AND d.revision = dd.revision AND d.status IN ('RETURNED', 'RETURNED_TO_ADMIN')
       ORDER BY dd.due_at
       LIMIT 500`,
    );
    return r.rows.map((x) => ({
      ...map(x),
      documentNumber: (x.document_number as string | null) ?? null,
      docStatus: x.doc_status as string,
      siteId: x.site_id as string,
      creatorId: x.creator_id as string,
      typeCode: x.type_code as string,
    }));
  }

  /** The waiting allowance a stage carries, which is what its deadline is counted from. */
  async stepAllowanceHours(db: Db, workflowId: string, stepNo: number): Promise<number | null> {
    const r = await db.query<{ sla_hours: number | null }>(
      'SELECT sla_hours FROM workflow_steps WHERE workflow_id = $1 AND step_no = $2',
      [workflowId, stepNo],
    );
    return r.rows[0]?.sla_hours ?? null;
  }

  /** Claims the right to send one notice about one deadline. Only the run that inserts it sends. */
  async claimAlert(db: Db, deadlineId: string, kind: 'due_soon' | 'overdue'): Promise<boolean> {
    const r = await db.query(
      'INSERT INTO deadline_alerts (deadline_id, kind) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [deadlineId, kind],
    );
    return (r.rowCount ?? 0) > 0;
  }
}
