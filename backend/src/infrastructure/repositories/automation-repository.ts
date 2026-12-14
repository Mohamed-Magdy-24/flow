import type { Db } from '../db/pool.js';
import type { AutomationDefinition } from '../../domain/automation-definition.js';
import type { AutomationReason, AutomationTriggerType } from '../../domain/automation-policy.js';

/**
 * Every query the automation engine makes. The queue is these tables: a run and each of its steps are
 * rows, claimed with a lease, so a process that dies is resumed and a second replica cannot run the
 * same step at the same time.
 */

export type WorkflowStatus = 'draft' | 'live' | 'paused';
export type VersionStatus = 'draft' | 'published' | 'superseded';
export type RunStatus = 'queued' | 'running' | 'waiting' | 'succeeded' | 'failed' | 'cancelled';
export type StepStatus = 'pending' | 'running' | 'waiting' | 'succeeded' | 'failed' | 'dead' | 'skipped' | 'cancelled';
export type EventState = 'pending' | 'claimed' | 'done' | 'filtered' | 'failed';

export interface WorkflowRow {
  id: string;
  nameEn: string;
  nameAr: string;
  siteId: string | null;
  ownerUserId: string;
  actingUserId: string;
  status: WorkflowStatus;
  currentVersionId: string | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  archivedAt: Date | null;
}

export interface VersionRow {
  id: string;
  workflowId: string;
  versionNo: number;
  definition: AutomationDefinition;
  status: VersionStatus;
  createdBy: string;
  createdAt: Date;
  publishedAt: Date | null;
  publishedBy: string | null;
}

export interface EventRow {
  id: string;
  type: AutomationTriggerType;
  documentId: string | null;
  siteId: string | null;
  actorId: string | null;
  payload: Record<string, unknown>;
  dedupeKey: string;
  state: EventState;
  reasonCode: string | null;
  occurredAt: Date;
}

export interface RunCursor {
  next?: string | null;
  stack?: { node: string; index: number; count: number }[];
  vars?: Record<string, unknown>;
}

export interface RunRow {
  id: string;
  workflowId: string;
  versionId: string;
  eventId: string;
  documentId: string | null;
  status: RunStatus;
  cursor: RunCursor;
  depth: number;
  parentRunId: string | null;
  cancelRequestedAt: Date | null;
  cancelledBy: string | null;
  versionNo: number | null;
  /** The paper this run stands for, by the number a person quotes; null while it is still a draft. */
  documentNumber: string | null;
  /** How many papers the run raised - a loop can raise more than one. */
  paperCount: number;
  error: string | null;
  reasonCode: string | null;
  startedAt: Date | null;
  finishedAt: Date | null;
  createdAt: Date;
}

export interface StepRow {
  id: string;
  runId: string;
  nodeId: string;
  nodeKind: string;
  loopIndex: number;
  seq: number;
  status: StepStatus;
  attempt: number;
  nextAttemptAt: Date | null;
  lockedUntil: Date | null;
  idempotencyKey: string;
  input: Record<string, unknown>;
  output: Record<string, unknown> | null;
  error: string | null;
  reasonCode: string | null;
  waitUntil: Date | null;
  startedAt: Date | null;
  finishedAt: Date | null;
  durationMs: number | null;
}

export interface AttemptRow {
  id: string;
  stepId: string;
  attemptNo: number;
  outcome: 'succeeded' | 'failed' | 'timeout' | 'refused';
  request: unknown;
  responseStatus: number | null;
  responseBody: string | null;
  error: string | null;
  reasonCode: string | null;
  /** What the body left out, by name. A fact about the send, not an error. */
  droppedFields: string[];
  startedAt: Date;
  finishedAt: Date | null;
  durationMs: number | null;
}

const workflowColumns = `id, name_en, name_ar, site_id, owner_user_id, acting_user_id, status, current_version_id, created_by, created_at, updated_at, archived_at`;
const versionColumns = `id, workflow_id, version_no, definition, status, created_by, created_at, published_at, published_by`;
const eventColumns = `id, type, document_id, site_id, actor_id, payload, dedupe_key, state, reason_code, occurred_at`;
const runColumns = `r.id, r.workflow_id, r.version_id, r.event_id, r.document_id, r.status, r.cursor, r.depth, r.parent_run_id, r.cancel_requested_at, r.cancelled_by, v.version_no, d.number AS document_number,
  (SELECT count(DISTINCT s.output->>'paperId') FROM automation_steps s WHERE s.run_id = r.id AND s.output ? 'paperId') AS paper_count,
  r.error, r.reason_code, r.started_at, r.finished_at, r.created_at`;
const runFrom = `automation_runs r LEFT JOIN automation_versions v ON v.id = r.version_id LEFT JOIN documents d ON d.id = r.document_id`;
const stepColumns = `id, run_id, node_id, node_kind, loop_index, seq, status, attempt, next_attempt_at, locked_until, idempotency_key, input, output, error, reason_code, wait_until, started_at, finished_at, duration_ms`;

const mapWorkflow = (r: Record<string, unknown>): WorkflowRow => ({
  id: r.id as string,
  nameEn: r.name_en as string,
  nameAr: r.name_ar as string,
  siteId: (r.site_id as string | null) ?? null,
  ownerUserId: r.owner_user_id as string,
  actingUserId: r.acting_user_id as string,
  status: r.status as WorkflowStatus,
  currentVersionId: (r.current_version_id as string | null) ?? null,
  createdBy: r.created_by as string,
  createdAt: r.created_at as Date,
  updatedAt: r.updated_at as Date,
  archivedAt: (r.archived_at as Date | null) ?? null,
});

const mapVersion = (r: Record<string, unknown>): VersionRow => ({
  id: r.id as string,
  workflowId: r.workflow_id as string,
  versionNo: r.version_no as number,
  definition: r.definition as AutomationDefinition,
  status: r.status as VersionStatus,
  createdBy: r.created_by as string,
  createdAt: r.created_at as Date,
  publishedAt: (r.published_at as Date | null) ?? null,
  publishedBy: (r.published_by as string | null) ?? null,
});

const mapEvent = (r: Record<string, unknown>): EventRow => ({
  id: r.id as string,
  type: r.type as AutomationTriggerType,
  documentId: (r.document_id as string | null) ?? null,
  siteId: (r.site_id as string | null) ?? null,
  actorId: (r.actor_id as string | null) ?? null,
  payload: (r.payload as Record<string, unknown>) ?? {},
  dedupeKey: r.dedupe_key as string,
  state: r.state as EventState,
  reasonCode: (r.reason_code as string | null) ?? null,
  occurredAt: r.occurred_at as Date,
});

const mapRun = (r: Record<string, unknown>): RunRow => ({
  id: r.id as string,
  workflowId: r.workflow_id as string,
  versionId: r.version_id as string,
  eventId: r.event_id as string,
  documentId: (r.document_id as string | null) ?? null,
  status: r.status as RunStatus,
  cursor: (r.cursor as RunCursor) ?? {},
  depth: r.depth as number,
  parentRunId: (r.parent_run_id as string | null) ?? null,
  cancelRequestedAt: (r.cancel_requested_at as Date | null) ?? null,
  cancelledBy: (r.cancelled_by as string | null) ?? null,
  versionNo: (r.version_no as number | null) ?? null,
  documentNumber: (r.document_number as string | null) ?? null,
  paperCount: Number(r.paper_count ?? 0),
  error: (r.error as string | null) ?? null,
  reasonCode: (r.reason_code as string | null) ?? null,
  startedAt: (r.started_at as Date | null) ?? null,
  finishedAt: (r.finished_at as Date | null) ?? null,
  createdAt: r.created_at as Date,
});

const mapStep = (r: Record<string, unknown>): StepRow => ({
  id: r.id as string,
  runId: r.run_id as string,
  nodeId: r.node_id as string,
  nodeKind: r.node_kind as string,
  loopIndex: r.loop_index as number,
  seq: r.seq as number,
  status: r.status as StepStatus,
  attempt: r.attempt as number,
  nextAttemptAt: (r.next_attempt_at as Date | null) ?? null,
  lockedUntil: (r.locked_until as Date | null) ?? null,
  idempotencyKey: r.idempotency_key as string,
  input: (r.input as Record<string, unknown>) ?? {},
  output: (r.output as Record<string, unknown> | null) ?? null,
  error: (r.error as string | null) ?? null,
  reasonCode: (r.reason_code as string | null) ?? null,
  waitUntil: (r.wait_until as Date | null) ?? null,
  startedAt: (r.started_at as Date | null) ?? null,
  finishedAt: (r.finished_at as Date | null) ?? null,
  durationMs: (r.duration_ms as number | null) ?? null,
});

export class AutomationRepository {
  // ---------------------------------------------------------------- workflows and versions

  async listWorkflows(db: Db, includeArchived = false): Promise<WorkflowRow[]> {
    const r = await db.query(`SELECT ${workflowColumns} FROM automation_workflows ${includeArchived ? '' : 'WHERE archived_at IS NULL'} ORDER BY created_at DESC`);
    return r.rows.map(mapWorkflow);
  }

  async workflow(db: Db, id: string): Promise<WorkflowRow | null> {
    const r = await db.query(`SELECT ${workflowColumns} FROM automation_workflows WHERE id = $1`, [id]);
    return r.rows[0] ? mapWorkflow(r.rows[0]) : null;
  }

  async insertWorkflow(
    db: Db,
    p: { nameEn: string; nameAr: string; siteId: string | null; ownerUserId: string; actingUserId: string; createdBy: string },
  ): Promise<WorkflowRow> {
    const r = await db.query(
      `INSERT INTO automation_workflows (name_en, name_ar, site_id, owner_user_id, acting_user_id, created_by)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${workflowColumns}`,
      [p.nameEn, p.nameAr, p.siteId, p.ownerUserId, p.actingUserId, p.createdBy],
    );
    return mapWorkflow(r.rows[0]!);
  }

  async updateWorkflow(
    db: Db,
    id: string,
    p: { nameEn?: string; nameAr?: string; siteId?: string | null; ownerUserId?: string; actingUserId?: string },
  ): Promise<void> {
    await db.query(
      `UPDATE automation_workflows SET
         name_en = COALESCE($2, name_en),
         name_ar = COALESCE($3, name_ar),
         site_id = CASE WHEN $4 THEN $5 ELSE site_id END,
         owner_user_id = COALESCE($6, owner_user_id),
         acting_user_id = COALESCE($7, acting_user_id),
         updated_at = now()
       WHERE id = $1`,
      [id, p.nameEn ?? null, p.nameAr ?? null, p.siteId !== undefined, p.siteId ?? null, p.ownerUserId ?? null, p.actingUserId ?? null],
    );
  }

  async setWorkflowStatus(db: Db, id: string, status: WorkflowStatus): Promise<void> {
    await db.query('UPDATE automation_workflows SET status = $2, updated_at = now() WHERE id = $1', [id, status]);
  }

  async setCurrentVersion(db: Db, id: string, versionId: string): Promise<void> {
    await db.query('UPDATE automation_workflows SET current_version_id = $2, updated_at = now() WHERE id = $1', [id, versionId]);
  }

  async archiveWorkflow(db: Db, id: string): Promise<void> {
    await db.query(`UPDATE automation_workflows SET archived_at = now(), status = 'paused', updated_at = now() WHERE id = $1`, [id]);
  }

  async versions(db: Db, workflowId: string): Promise<VersionRow[]> {
    const r = await db.query(`SELECT ${versionColumns} FROM automation_versions WHERE workflow_id = $1 ORDER BY version_no DESC`, [workflowId]);
    return r.rows.map(mapVersion);
  }

  async version(db: Db, id: string): Promise<VersionRow | null> {
    const r = await db.query(`SELECT ${versionColumns} FROM automation_versions WHERE id = $1`, [id]);
    return r.rows[0] ? mapVersion(r.rows[0]) : null;
  }

  /** Whether this revision of the paper carries a signature, which freezes what the fields say. */
  async hasSignatureOnRevision(db: Db, documentId: string, revision: number): Promise<boolean> {
    const r = await db.query('SELECT 1 FROM document_signatures WHERE document_id = $1 AND revision = $2 LIMIT 1', [documentId, revision]);
    return (r.rowCount ?? 0) > 0;
  }

  async latestVersion(db: Db, workflowId: string): Promise<VersionRow | null> {
    const r = await db.query(`SELECT ${versionColumns} FROM automation_versions WHERE workflow_id = $1 ORDER BY version_no DESC LIMIT 1`, [workflowId]);
    return r.rows[0] ? mapVersion(r.rows[0]) : null;
  }

  /** Writes the next version of a workflow. A published version is never touched, only superseded. */
  async insertVersion(db: Db, p: { workflowId: string; definition: AutomationDefinition; createdBy: string }): Promise<VersionRow> {
    const r = await db.query(
      `INSERT INTO automation_versions (workflow_id, version_no, definition, created_by)
       VALUES ($1, COALESCE((SELECT max(version_no) FROM automation_versions WHERE workflow_id = $1), 0) + 1, $2, $3)
       RETURNING ${versionColumns}`,
      [p.workflowId, JSON.stringify(p.definition), p.createdBy],
    );
    return mapVersion(r.rows[0]!);
  }

  async updateDraftVersion(db: Db, id: string, definition: AutomationDefinition): Promise<void> {
    await db.query(`UPDATE automation_versions SET definition = $2 WHERE id = $1 AND status = 'draft'`, [id, JSON.stringify(definition)]);
  }

  async publishVersion(db: Db, p: { workflowId: string; versionId: string; publishedBy: string }): Promise<void> {
    await db.query(`UPDATE automation_versions SET status = 'superseded' WHERE workflow_id = $1 AND status = 'published'`, [p.workflowId]);
    await db.query(`UPDATE automation_versions SET status = 'published', published_at = now(), published_by = $2 WHERE id = $1`, [p.versionId, p.publishedBy]);
    await db.query('UPDATE automation_workflows SET current_version_id = $2, status = CASE WHEN status = \'draft\' THEN \'live\' ELSE status END, updated_at = now() WHERE id = $1', [
      p.workflowId,
      p.versionId,
    ]);
  }

  /** The trigger index: which live version hears which trigger type, so the paper side asks one question. */
  async replaceTriggerIndex(db: Db, p: { workflowId: string; versionId: string; types: readonly string[] }): Promise<void> {
    await db.query('DELETE FROM automation_trigger_index WHERE workflow_id = $1', [p.workflowId]);
    for (const type of new Set(p.types)) {
      await db.query('INSERT INTO automation_trigger_index (workflow_id, version_id, trigger_type) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [p.workflowId, p.versionId, type]);
    }
  }

  async clearTriggerIndex(db: Db, workflowId: string): Promise<void> {
    await db.query('DELETE FROM automation_trigger_index WHERE workflow_id = $1', [workflowId]);
  }

  /** Every live workflow that hears this trigger type, with the version it is on. */
  async subscribers(db: Db, type: string): Promise<{ workflowId: string; versionId: string }[]> {
    const r = await db.query<{ workflow_id: string; version_id: string }>(
      `SELECT i.workflow_id, i.version_id
         FROM automation_trigger_index i
         JOIN automation_workflows w ON w.id = i.workflow_id
        WHERE i.trigger_type = $1 AND w.status = 'live' AND w.archived_at IS NULL`,
      [type],
    );
    return r.rows.map((x) => ({ workflowId: x.workflow_id, versionId: x.version_id }));
  }

  async hasSubscriber(db: Db, type: string): Promise<boolean> {
    const r = await db.query(
      `SELECT 1 FROM automation_trigger_index i JOIN automation_workflows w ON w.id = i.workflow_id
        WHERE i.trigger_type = $1 AND w.status = 'live' AND w.archived_at IS NULL LIMIT 1`,
      [type],
    );
    return (r.rowCount ?? 0) > 0;
  }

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

  // ---------------------------------------------------------------- webhook tokens

  async insertToken(db: Db, p: { workflowId: string; label: string; tokenHash: string }): Promise<string> {
    const r = await db.query<{ id: string }>(
      'INSERT INTO automation_webhook_tokens (workflow_id, label, token_hash) VALUES ($1,$2,$3) RETURNING id',
      [p.workflowId, p.label, p.tokenHash],
    );
    return r.rows[0]!.id;
  }

  async tokenWorkflow(db: Db, tokenHash: string): Promise<{ workflowId: string; tokenId: string; enabled: boolean } | null> {
    const r = await db.query(
      `SELECT t.id AS token_id, t.workflow_id, w.status, w.archived_at
         FROM automation_webhook_tokens t JOIN automation_workflows w ON w.id = t.workflow_id
        WHERE t.token_hash = $1 AND t.revoked_at IS NULL`,
      [tokenHash],
    );
    const row = r.rows[0];
    if (!row) return null;
    return { workflowId: row.workflow_id as string, tokenId: row.token_id as string, enabled: row.status === 'live' && row.archived_at === null };
  }

  async touchToken(db: Db, tokenId: string): Promise<void> {
    await db.query('UPDATE automation_webhook_tokens SET last_used_at = now() WHERE id = $1', [tokenId]);
  }

  async tokens(db: Db, workflowId: string): Promise<{ id: string; label: string; createdAt: Date; lastUsedAt: Date | null; revokedAt: Date | null }[]> {
    const r = await db.query(
      'SELECT id, label, created_at, last_used_at, revoked_at FROM automation_webhook_tokens WHERE workflow_id = $1 ORDER BY created_at DESC',
      [workflowId],
    );
    return r.rows.map((x) => ({
      id: x.id as string,
      label: x.label as string,
      createdAt: x.created_at as Date,
      lastUsedAt: (x.last_used_at as Date | null) ?? null,
      revokedAt: (x.revoked_at as Date | null) ?? null,
    }));
  }

  async revokeToken(db: Db, workflowId: string, tokenId: string): Promise<boolean> {
    const r = await db.query('UPDATE automation_webhook_tokens SET revoked_at = now() WHERE id = $1 AND workflow_id = $2 AND revoked_at IS NULL', [tokenId, workflowId]);
    return (r.rowCount ?? 0) > 0;
  }

  /** Writes what one event became for one workflow. A second pass over the same event is a no-op. */
  async recordDelivery(
    db: Db,
    p: { eventId: string; workflowId: string; outcome: 'run' | 'filtered' | 'failed'; reasonCode: AutomationReason | null; runId: string | null },
  ): Promise<boolean> {
    const r = await db.query(
      `INSERT INTO automation_event_deliveries (event_id, workflow_id, outcome, reason_code, run_id)
       VALUES ($1,$2,$3,$4,$5) ON CONFLICT (event_id, workflow_id) DO NOTHING`,
      [p.eventId, p.workflowId, p.outcome, p.reasonCode, p.runId],
    );
    return (r.rowCount ?? 0) > 0;
  }

  async deliveriesOfWorkflow(
    db: Db,
    workflowId: string,
    limit: number,
  ): Promise<{ eventId: string; type: string; outcome: string; reasonCode: string | null; runId: string | null; at: Date }[]> {
    const r = await db.query(
      `SELECT d.event_id, e.type, d.outcome, d.reason_code, d.run_id, d.created_at
         FROM automation_event_deliveries d JOIN automation_events e ON e.id = d.event_id
        WHERE d.workflow_id = $1 ORDER BY d.created_at DESC LIMIT $2`,
      [workflowId, limit],
    );
    return r.rows.map((x) => ({
      eventId: x.event_id as string,
      type: x.type as string,
      outcome: x.outcome as string,
      reasonCode: (x.reason_code as string | null) ?? null,
      runId: (x.run_id as string | null) ?? null,
      at: x.created_at as Date,
    }));
  }

  // ---------------------------------------------------------------- the product's own rows

  /** The document type a create_paper action names, with the form schema its values are checked against. */
  async documentTypeByCode(db: Db, code: string): Promise<{ id: string; code: string; workflowId: string; nameEn: string; nameAr: string; formSchema: unknown } | null> {
    const r = await db.query(
      'SELECT id, code, workflow_id, name_en, name_ar, form_schema FROM document_types WHERE code = $1',
      [code],
    );
    const row = r.rows[0];
    if (!row) return null;
    return {
      id: row.id as string,
      code: row.code as string,
      workflowId: row.workflow_id as string,
      nameEn: row.name_en as string,
      nameAr: row.name_ar as string,
      formSchema: row.form_schema,
    };
  }

  /** A person's name for the record, including an account that has since been disabled. */
  async userName(db: Db, id: string): Promise<string | null> {
    const r = await db.query('SELECT full_name FROM users WHERE id = $1', [id]);
    return (r.rows[0]?.full_name as string | undefined) ?? null;
  }

  async documentById(
    db: Db,
    id: string,
    lock = false,
  ): Promise<{
    id: string;
    docTypeId: string;
    workflowId: string;
    number: string | null;
    siteId: string;
    departmentId: string | null;
    creatorId: string;
    status: string;
    currentStep: number | null;
    amount: string | null;
    currency: string | null;
    summary: string;
    payload: Record<string, unknown>;
    version: number;
    revision: number;
    approvalFields: string[];
  } | null> {
    const r = await db.query(
      `SELECT id, doc_type_id, workflow_id, number, site_id, department_id, creator_id, status, current_step,
              amount, currency, summary, payload, version, revision, approval_fields
         FROM documents WHERE id = $1${lock ? ' FOR UPDATE' : ''}`,
      [id],
    );
    const row = r.rows[0];
    if (!row) return null;
    return {
      id: row.id as string,
      docTypeId: row.doc_type_id as string,
      workflowId: row.workflow_id as string,
      number: (row.number as string | null) ?? null,
      siteId: row.site_id as string,
      departmentId: (row.department_id as string | null) ?? null,
      creatorId: row.creator_id as string,
      status: row.status as string,
      currentStep: (row.current_step as number | null) ?? null,
      amount: (row.amount as string | null) ?? null,
      currency: (row.currency as string | null) ?? null,
      summary: row.summary as string,
      payload: (row.payload as Record<string, unknown>) ?? {},
      version: row.version as number,
      revision: row.revision as number,
      approvalFields: row.approval_fields as string[],
    };
  }

  /** The paper a step already raised, found by the unique column that makes it impossible to raise two. */
  async documentOfStep(db: Db, stepId: string): Promise<string | null> {
    const r = await db.query('SELECT id FROM documents WHERE automation_step_id = $1', [stepId]);
    return (r.rows[0]?.id as string | undefined) ?? null;
  }

  /** The first active account holding a role in a factory: what "assign to a role" resolves to. */
  async firstAccountWithRole(db: Db, role: string, siteId: string): Promise<string | null> {
    const r = await db.query(
      `SELECT u.id
         FROM users u
         JOIN user_roles ur ON ur.user_id = u.id
         JOIN roles r ON r.id = ur.role_id
        WHERE r.code = $1 AND u.status = 'active'
          AND EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = $2)
        ORDER BY u.created_at LIMIT 1`,
      [role, siteId],
    );
    return (r.rows[0]?.id as string | undefined) ?? null;
  }

  async accountActive(db: Db, userId: string): Promise<boolean> {
    const r = await db.query(`SELECT 1 FROM users WHERE id = $1 AND status = 'active'`, [userId]);
    return (r.rowCount ?? 0) > 0;
  }

  async grantedTypeCodes(db: Db, userId: string): Promise<string[]> {
    const r = await db.query(
      `SELECT t.code FROM user_type_grants g JOIN document_types t ON t.id = g.doc_type_id WHERE g.user_id = $1`,
      [userId],
    );
    return r.rows.map((x) => x.code as string);
  }

  async documentTypeById(db: Db, id: string): Promise<{ id: string; code: string; formSchema: unknown } | null> {
    const r = await db.query('SELECT id, code, form_schema FROM document_types WHERE id = $1', [id]);
    const row = r.rows[0];
    if (!row) return null;
    return { id: row.id as string, code: row.code as string, formSchema: row.form_schema };
  }

  /** The holder of the paper's open stage, or null when no stage is open. */
  async currentStepHolder(db: Db, documentId: string): Promise<string | null> {
    const r = await db.query(
      `SELECT s.assignee_id
         FROM step_instances s JOIN documents d ON d.id = s.document_id
        WHERE s.document_id = $1 AND s.revision = d.revision AND s.decided_at IS NULL
        ORDER BY s.step_no DESC LIMIT 1`,
      [documentId],
    );
    return (r.rows[0]?.assignee_id as string | undefined) ?? null;
  }

  /** Active accounts holding one role in one factory, for a notify that names a role. */
  async accountsWithRole(db: Db, role: string, siteId: string | null): Promise<string[]> {
    const r = await db.query(
      `SELECT DISTINCT u.id
         FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id
        WHERE r.code = $1 AND u.status = 'active'
          AND ($2::uuid IS NULL OR EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = $2))`,
      [role, siteId],
    );
    return r.rows.map((x) => x.id as string);
  }

  /** Writes a field on a paper, from the engine, bumping the version the rest of the app locks on. */
  async updateDocumentContent(
    db: Db,
    p: { id: string; amount?: string | null; currency?: string | null; summary?: string; payload?: Record<string, unknown> },
  ): Promise<void> {
    await db.query(
      `UPDATE documents SET
         amount = CASE WHEN $2 THEN $3 ELSE amount END,
         currency = CASE WHEN $4 THEN $5 ELSE currency END,
         summary = COALESCE($6, summary),
         payload = COALESCE($7::jsonb, payload),
         version = version + 1,
         updated_at = now()
       WHERE id = $1`,
      [p.id, p.amount !== undefined, p.amount ?? null, p.currency !== undefined, p.currency ?? null, p.summary ?? null, p.payload === undefined ? null : JSON.stringify(p.payload)],
    );
  }

  /** The id of a document type by its code, so a capability can be asked about that type and not the company. */
  async typeIdByCode(db: Db, code: string): Promise<string | null> {
    const r = await db.query('SELECT id FROM document_types WHERE code = $1', [code]);
    return (r.rows[0]?.id as string | undefined) ?? null;
  }

  async allTypeCodes(db: Db): Promise<{ code: string; formSchema: unknown }[]> {
    const r = await db.query('SELECT code, form_schema FROM document_types ORDER BY code');
    return r.rows.map((x) => ({ code: x.code as string, formSchema: x.form_schema }));
  }

  async statusCodes(db: Db): Promise<string[]> {
    const r = await db.query('SELECT DISTINCT code FROM document_type_statuses');
    return r.rows.map((x) => x.code as string);
  }

  async roleCodes(db: Db): Promise<string[]> {
    const r = await db.query('SELECT code FROM roles');
    return r.rows.map((x) => x.code as string);
  }

  async accountExists(db: Db, id: string): Promise<boolean> {
    const r = await db.query('SELECT 1 FROM users WHERE id = $1', [id]);
    return (r.rowCount ?? 0) > 0;
  }

  /** How each workflow has been doing lately, for the list: runs and dead steps in the last day. */
  async workflowStats(db: Db, ids: readonly string[]): Promise<Map<string, { runs24h: number; failed24h: number; deadSteps: number; lastRunAt: Date | null; lastRunStatus: string | null }>> {
    const out = new Map<string, { runs24h: number; failed24h: number; deadSteps: number; lastRunAt: Date | null; lastRunStatus: string | null }>();
    if (ids.length === 0) return out;
    const r = await db.query(
      `SELECT w.id,
              (SELECT count(*)::int FROM automation_runs r WHERE r.workflow_id = w.id AND r.created_at > now() - interval '24 hours') AS runs_24h,
              (SELECT count(*)::int FROM automation_runs r WHERE r.workflow_id = w.id AND r.status = 'failed' AND r.created_at > now() - interval '24 hours') AS failed_24h,
              (SELECT count(*)::int FROM automation_steps s JOIN automation_runs r ON r.id = s.run_id WHERE r.workflow_id = w.id AND s.status = 'dead') AS dead_steps,
              (SELECT max(r.created_at) FROM automation_runs r WHERE r.workflow_id = w.id) AS last_run_at,
              (SELECT r.status FROM automation_runs r WHERE r.workflow_id = w.id ORDER BY r.created_at DESC LIMIT 1) AS last_run_status
         FROM automation_workflows w WHERE w.id = ANY($1::uuid[])`,
      [ids],
    );
    for (const row of r.rows) {
      out.set(row.id as string, {
        runs24h: row.runs_24h as number,
        failed24h: row.failed_24h as number,
        deadSteps: row.dead_steps as number,
        lastRunAt: (row.last_run_at as Date | null) ?? null,
        lastRunStatus: (row.last_run_status as string | null) ?? null,
      });
    }
    return out;
  }

  // ---------------------------------------------------------------- overview

  async overview(db: Db): Promise<{ workflows: number; live: number; runs24h: number; failed24h: number; deadSteps: number }> {
    const r = await db.query(
      `SELECT
         (SELECT count(*)::int FROM automation_workflows WHERE archived_at IS NULL) AS workflows,
         (SELECT count(*)::int FROM automation_workflows WHERE status = 'live' AND archived_at IS NULL) AS live,
         (SELECT count(*)::int FROM automation_runs WHERE created_at > now() - interval '24 hours') AS runs_24h,
         (SELECT count(*)::int FROM automation_runs WHERE status = 'failed' AND created_at > now() - interval '24 hours') AS failed_24h,
         (SELECT count(*)::int FROM automation_steps WHERE status = 'dead') AS dead_steps`,
    );
    const row = r.rows[0]!;
    return {
      workflows: row.workflows as number,
      live: row.live as number,
      runs24h: row.runs_24h as number,
      failed24h: row.failed_24h as number,
      deadSteps: row.dead_steps as number,
    };
  }
}
