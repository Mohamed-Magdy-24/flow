import { __AutomationRunRepository_attemptsOfStep as __delegate_AutomationRunRepository_attemptsOfStep, __AutomationRunRepository_readySteps as __delegate_AutomationRunRepository_readySteps, __AutomationRunRepository_runs as __delegate_AutomationRunRepository_runs, __AutomationRunRepository_insertEvent as __delegate_AutomationRunRepository_insertEvent, __AutomationRunRepository_insertRun as __delegate_AutomationRunRepository_insertRun, __AutomationRunRepository_insertStep as __delegate_AutomationRunRepository_insertStep, __AutomationRunRepository_claimStep as __delegate_AutomationRunRepository_claimStep, __AutomationRunRepository_failStep as __delegate_AutomationRunRepository_failStep, __AutomationRunRepository_succeedStep as __delegate_AutomationRunRepository_succeedStep, __AutomationRunRepository_reclaimStaleSteps as __delegate_AutomationRunRepository_reclaimStaleSteps, __AutomationRunRepository_claimDueWaits as __delegate_AutomationRunRepository_claimDueWaits, __AutomationRunRepository_holdStep as __delegate_AutomationRunRepository_holdStep } from './run-step-persistence.js';
import type { Db } from '../../db/pool.js';
import type { AutomationReason } from '../../../domain/automation-policy.js';
import { eventColumns, mapEvent, mapRun, mapStep, runColumns, runFrom, stepColumns, type AttemptRow, type EventRow, type RunCursor, type RunRow, type RunStatus, type StepFailureStatus, type StepRow } from '../automation-rows.js';

export class AutomationRunRepository {
  // ---------------------------------------------------------------- events

  /** Writes the event once. A second delivery of the same thing returns null instead of a second row. */
async pendingEvents(db: Db, limit: number): Promise<EventRow[]> {
    const r = await db.query(`SELECT ${eventColumns} FROM automation_events WHERE state = 'pending' ORDER BY occurred_at LIMIT $1`, [limit]);
    return r.rows.map(mapEvent);
  }
async event(db: Db, id: string): Promise<EventRow | null> {
    const r = await db.query(`SELECT ${eventColumns} FROM automation_events WHERE id = $1`, [id]);
    return r.rows[0] ? mapEvent(r.rows[0]) : null;
  }
async claimEvent(db: Db, id: string): Promise<boolean> {
    const r = await db.query(`UPDATE automation_events SET state = 'claimed' WHERE id = $1 AND state = 'pending'`, [id]);
    return (r.rowCount ?? 0) > 0;
  }
async closeEvent(db: Db, id: string, state: 'done' | 'filtered' | 'failed', reasonCode: AutomationReason | null): Promise<void> {
    await db.query('UPDATE automation_events SET state = $2, reason_code = $3 WHERE id = $1', [id, state, reasonCode]);
  }
async recentEvents(db: Db, limit: number): Promise<EventRow[]> {
    const r = await db.query(`SELECT ${eventColumns} FROM automation_events ORDER BY created_at DESC LIMIT $1`, [limit]);
    return r.rows.map(mapEvent);
  }
async run(db: Db, id: string): Promise<RunRow | null> {
    const r = await db.query(`SELECT ${runColumns} FROM ${runFrom} WHERE r.id = $1`, [id]);
    return r.rows[0] ? mapRun(r.rows[0]) : null;
  }
async setRunDocument(db: Db, id: string, documentId: string): Promise<void> {
    await db.query('UPDATE automation_runs SET document_id = $2 WHERE id = $1 AND document_id IS NULL', [id, documentId]);
  }
async setRunCursor(db: Db, id: string, cursor: RunCursor): Promise<void> {
    await db.query('UPDATE automation_runs SET cursor = $2 WHERE id = $1', [id, JSON.stringify(cursor)]);
  }
async finishRun(db: Db, id: string, status: RunStatus, reasonCode: AutomationReason | null, error: string | null): Promise<void> {
    await db.query(
      `UPDATE automation_runs SET status = $2, reason_code = $3, error = $4, finished_at = now() WHERE id = $1 AND status NOT IN ('succeeded','failed','cancelled')`,
      [id, status, reasonCode, error],
    );
  }
async setRunStatus(db: Db, id: string, status: RunStatus): Promise<void> {
    await db.query(`UPDATE automation_runs SET status = $2 WHERE id = $1 AND status NOT IN ('succeeded','failed','cancelled')`, [id, status]);
  }
async requestCancel(db: Db, id: string, by: string): Promise<void> {
    await db.query('UPDATE automation_runs SET cancel_requested_at = now(), cancelled_by = $2 WHERE id = $1', [id, by]);
  }
async step(db: Db, id: string): Promise<StepRow | null> {
    const r = await db.query(`SELECT ${stepColumns} FROM automation_steps WHERE id = $1`, [id]);
    return r.rows[0] ? mapStep(r.rows[0]) : null;
  }
async stepsOfRun(db: Db, runId: string): Promise<StepRow[]> {
    const r = await db.query(`SELECT ${stepColumns} FROM automation_steps WHERE run_id = $1 ORDER BY seq, loop_index, created_at`, [runId]);
    return r.rows.map(mapStep);
  }
async waitStep(db: Db, p: { id: string; until: Date; durationMs: number; output: {[key: string]: unknown} | null }): Promise<void> {
    await db.query(
      `UPDATE automation_steps SET status = 'waiting', wait_until = $2, locked_until = NULL, duration_ms = $3, output = $4 WHERE id = $1`,
      [p.id, p.until, p.durationMs, p.output === null ? null : JSON.stringify(p.output)],
    );
  }
async skipStep(db: Db, p: { id: string; reasonCode: AutomationReason; detail: string }): Promise<void> {
    await db.query(`UPDATE automation_steps SET status = 'skipped', reason_code = $2, error = $3, finished_at = now() WHERE id = $1`, [
      p.id,
      p.reasonCode,
      p.detail.slice(0, 2000),
    ]);
  }
async cancelStep(db: Db, id: string): Promise<void> {
    await db.query(`UPDATE automation_steps SET status = 'cancelled', finished_at = now() WHERE id = $1 AND status IN ('pending','failed','waiting','running')`, [id]);
  }
async replayStep(db: Db, p: { id: string; by: string }): Promise<boolean> {
    const r = await db.query(
      `UPDATE automation_steps SET status = 'pending', attempt = 0, error = NULL, reason_code = NULL,
         next_attempt_at = now(), locked_until = NULL, finished_at = NULL, replayed_by = $2, replayed_at = now()
       WHERE id = $1 AND status = 'dead'`,
      [p.id, p.by],
    );
    return (r.rowCount ?? 0) > 0;
  }
async lockRun(db: Db, id: string): Promise<RunRow | null> {
    const r = await db.query(`SELECT ${runColumns} FROM ${runFrom} WHERE r.id = $1 FOR UPDATE OF r`, [id]);
    return r.rows[0] ? mapRun(r.rows[0]) : null;
  }
async reopenRun(db: Db, id: string): Promise<void> {
    await db.query(
      `UPDATE automation_runs SET status = 'running', finished_at = NULL, error = NULL, reason_code = NULL
        WHERE id = $1 AND status IN ('failed','cancelled','waiting','queued','succeeded')`,
      [id],
    );
  }
async cancelOpenSteps(db: Db, runId: string): Promise<number> {
    const r = await db.query(
      `UPDATE automation_steps SET status = 'cancelled', finished_at = now()
        WHERE run_id = $1 AND status IN ('pending','failed','waiting')`,
      [runId],
    );
    return r.rowCount ?? 0;
  }

  recordAttempt(db: Db, p: {
      stepId: string;
      outcome: 'succeeded' | 'failed' | 'timeout' | 'refused';
      request: unknown;
      responseStatus: number | null;
      responseBody: string | null;
      error: string | null;
      reasonCode: AutomationReason | null;
      startedAt: Date;
      durationMs: number;
      /** Keys the body would have carried but did not, because the value behind them was not there. */
      droppedFields?: readonly string[];
    }): Promise<void> { return __AutomationRunRepository_recordAttempt.call(this, db, p); }
  attemptsOfStep(db: Db, stepId: string): Promise<AttemptRow[]> { return __delegate_AutomationRunRepository_attemptsOfStep.call(this, db, stepId); }
  readySteps(db: Db, limit: number): Promise<string[]> { return __delegate_AutomationRunRepository_readySteps.call(this, db, limit); }
  runs(db: Db, filter: { workflowId?: string; status?: string; documentId?: string; limit: number }): Promise<RunRow[]> { return __delegate_AutomationRunRepository_runs.call(this, db, filter); }
  insertEvent(db: Db, p: { type: string; documentId: string | null; siteId: string | null; actorId: string | null; payload: {[key: string]: unknown}; dedupeKey: string }): Promise<string | null> { return __delegate_AutomationRunRepository_insertEvent.call(this, db, p); }
  insertRun(db: Db, p: { workflowId: string; versionId: string; eventId: string; documentId: string | null; depth: number; parentRunId: string | null }): Promise<string | null> { return __delegate_AutomationRunRepository_insertRun.call(this, db, p); }
  insertStep(db: Db, p: { runId: string; nodeId: string; nodeKind: string; loopIndex: number; idempotencyKey: string; input: {[key: string]: unknown} }): Promise<StepRow> { return __delegate_AutomationRunRepository_insertStep.call(this, db, p); }
  claimStep(db: Db, id: string, leaseSeconds: number): Promise<StepRow | null> { return __delegate_AutomationRunRepository_claimStep.call(this, db, id, leaseSeconds); }
  failStep(db: Db, p: { id: string; status: StepFailureStatus; error: string; reasonCode: AutomationReason; nextAttemptAt: Date | null; durationMs: number }): Promise<void> { return __delegate_AutomationRunRepository_failStep.call(this, db, p); }
  succeedStep(db: Db, p: { id: string; output: {[key: string]: unknown} | null; durationMs: number }): Promise<void> { return __delegate_AutomationRunRepository_succeedStep.call(this, db, p); }
  reclaimStaleSteps(db: Db): Promise<string[]> { return __delegate_AutomationRunRepository_reclaimStaleSteps.call(this, db); }
  claimDueWaits(db: Db, leaseSeconds: number): Promise<{ id: string; runId: string }[]> { return __delegate_AutomationRunRepository_claimDueWaits.call(this, db, leaseSeconds); }
  holdStep(db: Db, p: { id: string; nextLookAt: Date; output: {[key: string]: unknown} | null }): Promise<void> { return __delegate_AutomationRunRepository_holdStep.call(this, db, p); }
}


export const __AutomationRunRepository_recordAttempt: AutomationRunRepository['recordAttempt'] = async function(this: AutomationRunRepository, db: Db, p: {
      stepId: string;
      outcome: 'succeeded' | 'failed' | 'timeout' | 'refused';
      request: unknown;
      responseStatus: number | null;
      responseBody: string | null;
      error: string | null;
      reasonCode: AutomationReason | null;
      startedAt: Date;
      durationMs: number;
      /** Keys the body would have carried but did not, because the value behind them was not there. */
      droppedFields?: readonly string[];
    }) {
    await db.query(
      `INSERT INTO automation_step_attempts (step_id, attempt_no, outcome, request, response_status, response_body, error, reason_code, started_at, finished_at, duration_ms, dropped_fields)
       VALUES ($1, COALESCE((SELECT max(attempt_no) FROM automation_step_attempts WHERE step_id = $1), 0) + 1, $2,$3,$4,$5,$6,$7,$8,now(),$9,$10)`,
      [
        p.stepId,
        p.outcome,
        p.request === undefined ? null : JSON.stringify(p.request),
        p.responseStatus,
        p.responseBody === null ? null : p.responseBody.slice(0, 4000),
        p.error === null ? null : p.error.slice(0, 2000),
        p.reasonCode,
        p.startedAt,
        p.durationMs,
        p.droppedFields ?? [],
      ],
    );
  };
