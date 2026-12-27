import type { Db } from '../../db/pool.js';
import type { AutomationReason } from '../../../domain/automation-policy.js';
import { mapRun, mapStep, runColumns, runFrom, stepColumns, type AttemptRow } from '../automation-rows.js';
import { AutomationRunRepository } from './part_0.js';

const __proto_AutomationRunRepository_attemptsOfStep: AutomationRunRepository['attemptsOfStep'] = async function(this: AutomationRunRepository, db: Db, stepId: string) {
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
  };
try { AutomationRunRepository.prototype.attemptsOfStep = __proto_AutomationRunRepository_attemptsOfStep; } catch { queueMicrotask(() => { AutomationRunRepository.prototype.attemptsOfStep = __proto_AutomationRunRepository_attemptsOfStep; }); }

const __proto_AutomationRunRepository_readySteps: AutomationRunRepository['readySteps'] = async function(this: AutomationRunRepository, db: Db, limit: number) {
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
  };
try { AutomationRunRepository.prototype.readySteps = __proto_AutomationRunRepository_readySteps; } catch { queueMicrotask(() => { AutomationRunRepository.prototype.readySteps = __proto_AutomationRunRepository_readySteps; }); }

const __proto_AutomationRunRepository_runs: AutomationRunRepository['runs'] = async function(this: AutomationRunRepository, db: Db, filter: { workflowId?: string; status?: string; documentId?: string; limit: number }) {
    const r = await db.query(
      `SELECT ${runColumns} FROM ${runFrom}
        WHERE ($1::uuid IS NULL OR r.workflow_id = $1)
          AND ($2::text IS NULL OR r.status = $2)
          AND ($3::uuid IS NULL OR r.document_id = $3)
        ORDER BY r.created_at DESC LIMIT $4`,
      [filter.workflowId ?? null, filter.status ?? null, filter.documentId ?? null, filter.limit],
    );
    return r.rows.map(mapRun);
  };
try { AutomationRunRepository.prototype.runs = __proto_AutomationRunRepository_runs; } catch { queueMicrotask(() => { AutomationRunRepository.prototype.runs = __proto_AutomationRunRepository_runs; }); }

const __proto_AutomationRunRepository_insertEvent: AutomationRunRepository['insertEvent'] = async function(this: AutomationRunRepository, db: Db, p: { type: string; documentId: string | null; siteId: string | null; actorId: string | null; payload: Record<string, unknown>; dedupeKey: string }) {
    const r = await db.query<{ id: string }>(
      `INSERT INTO automation_events (type, document_id, site_id, actor_id, payload, dedupe_key)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (dedupe_key) DO NOTHING
       RETURNING id`,
      [p.type, p.documentId, p.siteId, p.actorId, JSON.stringify(p.payload), p.dedupeKey],
    );
    return r.rows[0]?.id ?? null;
  };
try { AutomationRunRepository.prototype.insertEvent = __proto_AutomationRunRepository_insertEvent; } catch { queueMicrotask(() => { AutomationRunRepository.prototype.insertEvent = __proto_AutomationRunRepository_insertEvent; }); }

const __proto_AutomationRunRepository_insertRun: AutomationRunRepository['insertRun'] = async function(this: AutomationRunRepository, db: Db, p: { workflowId: string; versionId: string; eventId: string; documentId: string | null; depth: number; parentRunId: string | null }) {
    const r = await db.query<{ id: string }>(
      `INSERT INTO automation_runs (workflow_id, version_id, event_id, document_id, depth, parent_run_id, status, started_at)
       VALUES ($1,$2,$3,$4,$5,$6,'running',now())
       ON CONFLICT (workflow_id, event_id) DO NOTHING
       RETURNING id`,
      [p.workflowId, p.versionId, p.eventId, p.documentId, p.depth, p.parentRunId],
    );
    return r.rows[0]?.id ?? null;
  };
try { AutomationRunRepository.prototype.insertRun = __proto_AutomationRunRepository_insertRun; } catch { queueMicrotask(() => { AutomationRunRepository.prototype.insertRun = __proto_AutomationRunRepository_insertRun; }); }

const __proto_AutomationRunRepository_insertStep: AutomationRunRepository['insertStep'] = async function(this: AutomationRunRepository, db: Db, p: { runId: string; nodeId: string; nodeKind: string; loopIndex: number; idempotencyKey: string; input: Record<string, unknown> }) {
    const r = await db.query(
      `INSERT INTO automation_steps (run_id, node_id, node_kind, loop_index, seq, idempotency_key, input, next_attempt_at)
       VALUES ($1,$2,$3,$4, COALESCE((SELECT max(seq) FROM automation_steps WHERE run_id = $1), 0) + 1, $5, $6, now())
       ON CONFLICT (run_id, node_id, loop_index) DO UPDATE SET node_kind = EXCLUDED.node_kind
       RETURNING ${stepColumns}`,
      [p.runId, p.nodeId, p.nodeKind, p.loopIndex, p.idempotencyKey, JSON.stringify(p.input)],
    );
    return mapStep(r.rows[0]!);
  };
try { AutomationRunRepository.prototype.insertStep = __proto_AutomationRunRepository_insertStep; } catch { queueMicrotask(() => { AutomationRunRepository.prototype.insertStep = __proto_AutomationRunRepository_insertStep; }); }

const __proto_AutomationRunRepository_claimStep: AutomationRunRepository['claimStep'] = async function(this: AutomationRunRepository, db: Db, id: string, leaseSeconds: number) {
    const r = await db.query(
      `UPDATE automation_steps
          SET status = 'running', attempt = attempt + 1, locked_until = now() + ($2 || ' seconds')::interval,
              started_at = COALESCE(started_at, now()), next_attempt_at = NULL
        WHERE id = $1 AND status IN ('pending','failed') AND (next_attempt_at IS NULL OR next_attempt_at <= now())
        RETURNING ${stepColumns}`,
      [id, String(leaseSeconds)],
    );
    return r.rows[0] ? mapStep(r.rows[0]) : null;
  };
try { AutomationRunRepository.prototype.claimStep = __proto_AutomationRunRepository_claimStep; } catch { queueMicrotask(() => { AutomationRunRepository.prototype.claimStep = __proto_AutomationRunRepository_claimStep; }); }

const __proto_AutomationRunRepository_failStep: AutomationRunRepository['failStep'] = async function(this: AutomationRunRepository, db: Db, p: { id: string; status: 'failed' | 'dead'; error: string; reasonCode: AutomationReason; nextAttemptAt: Date | null; durationMs: number }) {
    await db.query(
      `UPDATE automation_steps SET status = $2, error = $3, reason_code = $4, next_attempt_at = $5,
         locked_until = NULL, duration_ms = $6, finished_at = CASE WHEN $2 = 'dead' THEN now() ELSE NULL END
       WHERE id = $1`,
      [p.id, p.status, p.error.slice(0, 2000), p.reasonCode, p.nextAttemptAt, p.durationMs],
    );
  };
try { AutomationRunRepository.prototype.failStep = __proto_AutomationRunRepository_failStep; } catch { queueMicrotask(() => { AutomationRunRepository.prototype.failStep = __proto_AutomationRunRepository_failStep; }); }

const __proto_AutomationRunRepository_succeedStep: AutomationRunRepository['succeedStep'] = async function(this: AutomationRunRepository, db: Db, p: { id: string; output: Record<string, unknown> | null; durationMs: number }) {
    await db.query(
      `UPDATE automation_steps SET status = 'succeeded', output = $2, duration_ms = $3, locked_until = NULL,
         error = NULL, reason_code = NULL, finished_at = now() WHERE id = $1`,
      [p.id, p.output === null ? null : JSON.stringify(p.output), p.durationMs],
    );
  };
try { AutomationRunRepository.prototype.succeedStep = __proto_AutomationRunRepository_succeedStep; } catch { queueMicrotask(() => { AutomationRunRepository.prototype.succeedStep = __proto_AutomationRunRepository_succeedStep; }); }

const __proto_AutomationRunRepository_reclaimStaleSteps: AutomationRunRepository['reclaimStaleSteps'] = async function(this: AutomationRunRepository, db: Db) {
    const r = await db.query<{ id: string }>(
      `UPDATE automation_steps
          SET status = 'failed', reason_code = 'stale_lease_recovered', locked_until = NULL, next_attempt_at = now(),
              error = COALESCE(error, 'the process that held this step stopped before it finished')
        WHERE status = 'running' AND locked_until IS NOT NULL AND locked_until < now()
        RETURNING id`,
    );
    return r.rows.map((x) => x.id);
  };
try { AutomationRunRepository.prototype.reclaimStaleSteps = __proto_AutomationRunRepository_reclaimStaleSteps; } catch { queueMicrotask(() => { AutomationRunRepository.prototype.reclaimStaleSteps = __proto_AutomationRunRepository_reclaimStaleSteps; }); }

const __proto_AutomationRunRepository_claimDueWaits: AutomationRunRepository['claimDueWaits'] = async function(this: AutomationRunRepository, db: Db, leaseSeconds: number) {
    const r = await db.query<{ id: string; run_id: string }>(
      `UPDATE automation_steps SET status = 'running', locked_until = now() + ($1 || ' seconds')::interval
        WHERE status = 'waiting' AND wait_until IS NOT NULL AND wait_until <= now()
        RETURNING id, run_id`,
      [String(leaseSeconds)],
    );
    return r.rows.map((x) => ({ id: x.id, runId: x.run_id }));
  };
try { AutomationRunRepository.prototype.claimDueWaits = __proto_AutomationRunRepository_claimDueWaits; } catch { queueMicrotask(() => { AutomationRunRepository.prototype.claimDueWaits = __proto_AutomationRunRepository_claimDueWaits; }); }
