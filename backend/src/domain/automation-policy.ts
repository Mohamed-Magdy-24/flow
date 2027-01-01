/**
 * The engine's own vocabulary: what can trigger a workflow, what it can do, why it stops, and how a
 * failed attempt waits before the next one. Pure: no I/O, no framework.
 *
 * Nothing here names a document type, a stage, a status or a field of a paper. Those are chosen in the
 * UI and checked against the installation's own data when a workflow is published.
 */

export const AUTOMATION_TRIGGER_TYPES = [
  'paper_created',
  'paper_submitted',
  'stage_approved',
  'stage_returned',
  'paper_status',
  'deadline_passed',
  'field_changed',
  'webhook',
  'schedule',
] as const;

export type AutomationTriggerType = (typeof AUTOMATION_TRIGGER_TYPES)[number];

export const AUTOMATION_ACTION_TYPES = [
  'create_paper',
  'set_field',
  'assign_stage',
  'decide',
  'webhook',
  'notify',
  'start_workflow',
] as const;

export type AutomationActionType = (typeof AUTOMATION_ACTION_TYPES)[number];

export const AUTOMATION_NODE_KINDS = ['trigger', 'condition', 'action', 'wait', 'loop', 'approve', 'end'] as const;
export type AutomationNodeKind = (typeof AUTOMATION_NODE_KINDS)[number];

/**
 * Every way an automation can stop, refuse or be turned away, in one closed list. Each code has a
 * sentence in English and in Arabic in the translation files, so a person always reads why.
 */
export const AUTOMATION_REASONS = [
  'definition_invalid',
  'trigger_missing',
  'trigger_duplicate',
  'trigger_unknown',
  'webhook_not_for_this_workflow',
  'node_unknown',
  'node_unreachable',
  'edge_invalid',
  'branch_incomplete',
  'loop_unbounded',
  'loop_nested',
  'loop_limit_reached',
  'action_unknown',
  'template_path_unknown',
  'type_unknown',
  'field_unknown',
  'field_not_writable_in_state',
  'field_refused_by_rule',
  'stage_unknown',
  'status_unknown',
  'role_unknown',
  'account_unknown',
  'workflow_unknown',
  'url_invalid',
  'timeout_out_of_range',
  'wait_too_long',
  'recursion_limit',
  'acting_account_unavailable',
  'automation_read_refused',
  'acting_account_not_allowed',
  'condition_not_met',
  'outbound_timeout',
  'outbound_http_error',
  'outbound_network_error',
  'paper_create_refused',
  'paper_submit_refused',
  'paper_not_found',
  'webhook_paper_required',
  'paper_out_of_reach',
  'paper_not_decidable',
  'step_not_open',
  'assignment_refused',
  'notification_refused',
  'attempt_exhausted',
  'stale_lease_recovered',
  'event_write_failed',
  'run_cancelled',
  'version_not_published',
  'workflow_archived',
  'token_unknown',
  'payload_too_large',
  'payload_invalid',
  'rate_limited',
  'internal_error',
] as const;

export type AutomationReason = (typeof AUTOMATION_REASONS)[number];

/** The codes a person is shown in the UI, so a test can prove every one has both languages. */
export const automationReasonIsKnown = (code: string): code is AutomationReason =>
  (AUTOMATION_REASONS as readonly string[]).includes(code);

/**
 * What a notification says where a value is not there for the account the workflow acts as. One phrase
 * per language, used by the notification text and by nothing else, so the same words appear wherever a
 * value is withheld.
 *
 * This is a value withheld from this reader, not a paper that has none: monitoring's "no amount" says
 * the paper carries no amount at all, and using it here would tell the reader the opposite of the truth.
 * The words are a deliberate absence, never an error, so they render muted and without an icon.
 */
export const WITHHELD_TEXT: { readonly [K in 'en' | 'ar']: string } = { en: 'not shared', ar: 'غير متاح' };

export interface RetryPolicy {
  /** Total attempts, the first one included. */
  readonly maxAttempts: number;
  readonly baseMs: number;
  readonly maxMs: number;
}

export const RETRY_DEFAULTS: RetryPolicy = { maxAttempts: 5, baseMs: 2_000, maxMs: 300_000 };

/**
 * The wait before attempt number `attempt + 1`: the exponential step capped, then jittered to between
 * half and the whole of it, so a hundred workflows that failed together do not all retry together.
 */
export function backoffDelayMs(attempt: number, policy: RetryPolicy, random: () => number): number {
  const step = Math.max(0, attempt - 1);
  const exponential = Math.min(policy.maxMs, policy.baseMs * 2 ** step);
  const jitter = 0.5 + random() * 0.5;
  return Math.round(exponential * jitter);
}

/** Bounds the engine enforces on a definition. They are limits of the machine, not of a business rule. */
export const AUTOMATION_LIMITS = {
  maxNodes: 80,
  maxLoopIterations: 100,
  maxDepth: 5,
  maxWaitSeconds: 30 * 24 * 60 * 60,
  maxBodyBytes: 64 * 1024,
  minTimeoutMs: 50,
  maxTimeoutMs: 120_000,
} as const;

/**
 * The key that makes one step's side effect happen once. It is stored on the step and sent as the
 * Idempotency-Key header on every outbound attempt, so a call that landed but whose answer we lost is
 * recognised by the other side instead of being acted on twice.
 */
export function stepIdempotencyKey(input: { workflowId: string; eventId: string; nodeId: string; loopIndex: number }): string {
  return `${input.workflowId}:${input.eventId}:${input.nodeId}:${input.loopIndex}`;
}

/** The event key that makes the same thing happening twice one event row. */
export function eventDedupeKey(input: { type: string; subject: string; revision?: string | number | null; slot?: string | null }): string {
  return [input.type, input.subject, input.revision ?? '', input.slot ?? ''].join(':');
}

/** What an approval or a return says in the audit trail when an automation made it, acting as its account. */
export interface AutomationVia {
  readonly workflowId: string;
  readonly runId: string;
  readonly stepId: string;
}
