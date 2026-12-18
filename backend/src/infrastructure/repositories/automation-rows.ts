import type { AutomationDefinition } from '../../domain/automation-definition.js';
import type { AutomationTriggerType } from '../../domain/automation-policy.js';

/**
 * The automation tables as rows: a run and each of its steps are rows, claimed with a lease, so a
 * process that dies is resumed and a second replica cannot run the same step at the same time.
 * The queries over them live in the workflow, run and lookup repositories beside this file.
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

export const workflowColumns = `id, name_en, name_ar, site_id, owner_user_id, acting_user_id, status, current_version_id, created_by, created_at, updated_at, archived_at`;
export const versionColumns = `id, workflow_id, version_no, definition, status, created_by, created_at, published_at, published_by`;
export const eventColumns = `id, type, document_id, site_id, actor_id, payload, dedupe_key, state, reason_code, occurred_at`;
export const runColumns = `r.id, r.workflow_id, r.version_id, r.event_id, r.document_id, r.status, r.cursor, r.depth, r.parent_run_id, r.cancel_requested_at, r.cancelled_by, v.version_no, d.number AS document_number,
  (SELECT count(DISTINCT s.output->>'paperId') FROM automation_steps s WHERE s.run_id = r.id AND s.output ? 'paperId') AS paper_count,
  r.error, r.reason_code, r.started_at, r.finished_at, r.created_at`;
export const runFrom = `automation_runs r LEFT JOIN automation_versions v ON v.id = r.version_id LEFT JOIN documents d ON d.id = r.document_id`;
export const stepColumns = `id, run_id, node_id, node_kind, loop_index, seq, status, attempt, next_attempt_at, locked_until, idempotency_key, input, output, error, reason_code, wait_until, started_at, finished_at, duration_ms`;

export const mapWorkflow = (r: Record<string, unknown>): WorkflowRow => ({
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

export const mapVersion = (r: Record<string, unknown>): VersionRow => ({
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

export const mapEvent = (r: Record<string, unknown>): EventRow => ({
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

export const mapRun = (r: Record<string, unknown>): RunRow => ({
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

export const mapStep = (r: Record<string, unknown>): StepRow => ({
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
