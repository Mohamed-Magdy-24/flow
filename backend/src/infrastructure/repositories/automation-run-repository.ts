import type { Db } from '../db/pool.js';
import type { AutomationReason } from '../../domain/automation-policy.js';
import {
  eventColumns,
  mapEvent,
  mapRun,
  mapStep,
  runColumns,
  runFrom,
  stepColumns,
  type AttemptRow,
  type EventRow,
  type RunCursor,
  type RunRow,
  type RunStatus,
  type StepRow,
} from './automation-rows.js';

/**
 * Events, runs and steps: the durable queue the engine works from — claiming with a lease,
 * recording each attempt, waiting, failing with backoff, cancelling and replaying.
 */
export class AutomationRunRepository {
  // ---------------------------------------------------------------- events

  /** Writes the event once. A second delivery of the same thing returns null instead of a second row. */
  async insertEvent(
    db: Db,
    p: { type: string; documentId: string | null; siteId: string | null; actorId: string | null; payload: Record<string, unknown>; dedupeKey: string },
  ): Promise<string | null> {
    const r = await db.query<{ id: string }>(
      `INSERT INTO automation_events (type, document_id, site_id, actor_id, payload, dedupe_key)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (dedupe_key) DO NOTHING
       RETURNING id`,
      [p.type, p.documentId, p.siteId, p.actorId, JSON.stringify(p.payload), p.dedupeKey],
    );
    return r.rows[0]?.id ?? null;
  }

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

  // ---------------------------------------------------------------- runs

  /** One run per workflow per event: the unique pair is the guard, a repeat returns null. */
  async insertRun(
    db: Db,
    p: { workflowId: string; versionId: string; eventId: string; documentId: string | null; depth: number; parentRunId: string | null },
  ): Promise<string | null> {
    const r = await db.query<{ id: string }>(
      `INSERT INTO automation_runs (workflow_id, version_id, event_id, document_id, depth, parent_run_id, status, started_at)
       VALUES ($1,$2,$3,$4,$5,$6,'running',now())
       ON CONFLICT (workflow_id, event_id) DO NOTHING
       RETURNING id`,
      [p.workflowId, p.versionId, p.eventId, p.documentId, p.depth, p.parentRunId],
    );
    return r.rows[0]?.id ?? null;
  }

  async run(db: Db, id: string): Promise<RunRow | null> {
    const r = await db.query(`SELECT ${runColumns} FROM ${runFrom} WHERE r.id = $1`, [id]);
    return r.rows[0] ? mapRun(r.rows[0]) : null;
  }

  async runs(
    db: Db,
    filter: { workflowId?: string; status?: string; documentId?: string; limit: number },
  ): Promise<RunRow[]> {
    const r = await db.query(
      `SELECT ${runColumns} FROM ${runFrom}
        WHERE ($1::uuid IS NULL OR r.workflow_id = $1)
          AND ($2::text IS NULL OR r.status = $2)
          AND ($3::uuid IS NULL OR r.document_id = $3)
        ORDER BY r.created_at DESC LIMIT $4`,
      [filter.workflowId ?? null, filter.status ?? null, filter.documentId ?? null, filter.limit],
    );
    return r.rows.map(mapRun);
  }

  /** The paper this run raised, so the run row itself names it instead of only the cursor's vars. */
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

  // ---------------------------------------------------------------- steps

  /** Writes the step once. A retry reuses the row, so this never makes a second one. */
  async insertStep(
    db: Db,
    p: { runId: string; nodeId: string; nodeKind: string; loopIndex: number; idempotencyKey: string; input: Record<string, unknown> },
  ): Promise<StepRow> {
    const r = await db.query(
      `INSERT INTO automation_steps (run_id, node_id, node_kind, loop_index, seq, idempotency_key, input, next_attempt_at)
       VALUES ($1,$2,$3,$4, COALESCE((SELECT max(seq) FROM automation_steps WHERE run_id = $1), 0) + 1, $5, $6, now())
       ON CONFLICT (run_id, node_id, loop_index) DO UPDATE SET node_kind = EXCLUDED.node_kind
       RETURNING ${stepColumns}`,
      [p.runId, p.nodeId, p.nodeKind, p.loopIndex, p.idempotencyKey, JSON.stringify(p.input)],
    );
    return mapStep(r.rows[0]!);
  }

  async step(db: Db, id: string): Promise<StepRow | null> {
    const r = await db.query(`SELECT ${stepColumns} FROM automation_steps WHERE id = $1`, [id]);
    return r.rows[0] ? mapStep(r.rows[0]) : null;
  }

  async stepsOfRun(db: Db, runId: string): Promise<StepRow[]> {
    const r = await db.query(`SELECT ${stepColumns} FROM automation_steps WHERE run_id = $1 ORDER BY seq, loop_index, created_at`, [runId]);
    return r.rows.map(mapStep);
  }

  /** Steps that are ready now, whose run is still alive. */
  async readySteps(db: Db, limit: number): Promise<string[]> {
    const r = await db.query<{ id: string }>(
      `SELECT s.id
         FROM automation_steps s
         JOIN automation_runs r ON r.id = s.run_id
        WHERE s.status IN ('pending','failed')
          AND (s.next_attempt_at IS NULL OR s.next_attempt_at <= now())
          AND r.status IN ('queued','running')
          AND r.cancel_requested_at IS NULL
        ORDER BY s.next_attempt_at NULLS FIRST, s.seq, s.created_at
        LIMIT $1`,
      [limit],
    );
    return r.rows.map((x) => x.id);
  }

  /**
   * Takes a step for one attempt. The lease is what a dead process leaves behind: nobody else can take
   * the step while the lease runs, and the sweeper takes it back when the lease expires.
   */
  async claimStep(db: Db, id: string, leaseSeconds: number): Promise<StepRow | null> {
    const r = await db.query(
      `UPDATE automation_steps
          SET status = 'running', attempt = attempt + 1, locked_until = now() + ($2 || ' seconds')::interval,
              started_at = COALESCE(started_at, now()), next_attempt_at = NULL
        WHERE id = $1 AND status IN ('pending','failed') AND (next_attempt_at IS NULL OR next_attempt_at <= now())
        RETURNING ${stepColumns}`,
      [id, String(leaseSeconds)],
    );
    return r.rows[0] ? mapStep(r.rows[0]) : null;
  }

  async succeedStep(
    db: Db,
    p: { id: string; output: Record<string, unknown> | null; durationMs: number },
  ): Promise<void> {
    await db.query(
      `UPDATE automation_steps SET status = 'succeeded', output = $2, duration_ms = $3, locked_until = NULL,
         error = NULL, reason_code = NULL, finished_at = now() WHERE id = $1`,
      [p.id, p.output === null ? null : JSON.stringify(p.output), p.durationMs],
    );
  }

  async failStep(
    db: Db,
    p: { id: string; status: 'failed' | 'dead'; error: string; reasonCode: AutomationReason; nextAttemptAt: Date | null; durationMs: number },
  ): Promise<void> {
    await db.query(
      `UPDATE automation_steps SET status = $2, error = $3, reason_code = $4, next_attempt_at = $5,
         locked_until = NULL, duration_ms = $6, finished_at = CASE WHEN $2 = 'dead' THEN now() ELSE NULL END
       WHERE id = $1`,
      [p.id, p.status, p.error.slice(0, 2000), p.reasonCode, p.nextAttemptAt, p.durationMs],
    );
  }

  async waitStep(db: Db, p: { id: string; until: Date; durationMs: number; output: Record<string, unknown> | null }): Promise<void> {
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

  /** Steps a dead process left claimed: the lease has run out. */
  async reclaimStaleSteps(db: Db): Promise<string[]> {
    const r = await db.query<{ id: string }>(
      `UPDATE automation_steps
          SET status = 'failed', reason_code = 'stale_lease_recovered', locked_until = NULL, next_attempt_at = now(),
              error = COALESCE(error, 'the process that held this step stopped before it finished')
        WHERE status = 'running' AND locked_until IS NOT NULL AND locked_until < now()
        RETURNING id`,
    );
    return r.rows.map((x) => x.id);
  }

  /**
   * Takes the waiting steps whose time has come. A wait that is over is done, not run again: the step
   * is claimed here so the executor finishes it instead of re-arming the same wait.
   */
  async claimDueWaits(db: Db, leaseSeconds: number): Promise<{ id: string; runId: string }[]> {
    const r = await db.query<{ id: string; run_id: string }>(
      `UPDATE automation_steps SET status = 'running', locked_until = now() + ($1 || ' seconds')::interval
        WHERE status = 'waiting' AND wait_until IS NOT NULL AND wait_until <= now()
        RETURNING id, run_id`,
      [String(leaseSeconds)],
    );
    return r.rows.map((x) => ({ id: x.id, runId: x.run_id }));
  }

  /** Puts a dead-lettered step back in the queue with a fresh budget, keeping what happened before. */
  async replayStep(db: Db, p: { id: string; by: string }): Promise<boolean> {
    const r = await db.query(
      `UPDATE automation_steps SET status = 'pending', attempt = 0, error = NULL, reason_code = NULL,
         next_attempt_at = now(), locked_until = NULL, finished_at = NULL, replayed_by = $2, replayed_at = now()
       WHERE id = $1 AND status = 'dead'`,
      [p.id, p.by],
    );
    return (r.rowCount ?? 0) > 0;
  }

  async recordAttempt(
    db: Db,
    p: {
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
    },
  ): Promise<void> {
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
  }

  async attemptsOfStep(db: Db, stepId: string): Promise<AttemptRow[]> {
    const r = await db.query(
      `SELECT id, step_id, attempt_no, outcome, request, response_status, response_body, error, reason_code, started_at, finished_at, duration_ms, dropped_fields
         FROM automation_step_attempts WHERE step_id = $1 ORDER BY attempt_no`,
      [stepId],
    );
    return r.rows.map((x) => ({
      id: x.id as string,
      stepId: x.step_id as string,
      attemptNo: x.attempt_no as number,
      outcome: x.outcome as AttemptRow['outcome'],
      request: x.request,
      responseStatus: (x.response_status as number | null) ?? null,
      responseBody: (x.response_body as string | null) ?? null,
      error: (x.error as string | null) ?? null,
      reasonCode: (x.reason_code as string | null) ?? null,
      droppedFields: (x.dropped_fields as string[] | null) ?? [],
      startedAt: x.started_at as Date,
      finishedAt: (x.finished_at as Date | null) ?? null,
      durationMs: (x.duration_ms as number | null) ?? null,
    }));
  }

  /** Locks one run for the short transaction that records a step and writes the next one. */
  async lockRun(db: Db, id: string): Promise<RunRow | null> {
    const r = await db.query(`SELECT ${runColumns} FROM ${runFrom} WHERE r.id = $1 FOR UPDATE OF r`, [id]);
    return r.rows[0] ? mapRun(r.rows[0]) : null;
  }

  /** Puts a failed or cancelled run back in flight, for a replay. */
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
}
