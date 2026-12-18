import type pg from 'pg';
import { AppError } from '../shared/errors.js';
import type { Principal } from '../domain/authorization.js';
import { hasSiteAccess } from '../domain/authorization.js';
import {
  stepIdempotencyKey,
  type AutomationReason,
  type RetryPolicy,
} from '../domain/automation-policy.js';
import {
  triggerConfigSchema,
  type DefinitionNode,
  type TriggerConfig,
} from '../domain/automation-definition.js';
import { evaluateCondition, type AutomationContext } from '../domain/automation-condition.js';
import { automationBody, mayReadThroughAutomation, maySeeAmount, visibleFieldKeys } from '../domain/rules/fields.js';
import type {
  EventRow,
  RunCursor,
  RunRow,
  VersionRow,
  WorkflowRow,
} from '../infrastructure/repositories/automation-repository.js';
import type { AutomationEngineStore } from './automation-ports.js';
import type { DocumentLifecycleService } from './document-lifecycle-service.js';
import type { DocumentActionsService } from './document-actions-service.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { IntegrationSecret } from '../infrastructure/security/integration-secret.js';
import type { Logger } from './ports.js';

export interface AutomationConfig {
  readonly retry: RetryPolicy;
  /** How long one executor holds a step before another may take it back. */
  readonly leaseSeconds: number;
  /** Steps one tick may run. */
  readonly batch: number;
  /** How deep start_workflow may chain. */
  readonly maxDepth: number;
  /** Default timeout for an outbound call whose node does not set one. */
  readonly httpTimeoutMs: number;
}

export interface AutomationEngineDeps {
  readonly pool: pg.Pool;
  readonly repo: AutomationEngineStore;
  readonly users: UserRepository;
  readonly lifecycle: DocumentLifecycleService;
  readonly actions: DocumentActionsService;
  readonly notifications: NotificationRepository;
  readonly audit: AuditRepository;
  readonly secrets: IntegrationSecret;
  readonly config: AutomationConfig;
  readonly log: Logger;
  readonly random?: (() => number) | undefined;
  readonly now?: (() => Date) | undefined;
  readonly fetchImpl?: typeof fetch | undefined;
}

export interface TickResult {
  recovered: number;
  woken: number;
  expanded: number;
  executed: number;
  dead: number;
}

export type NodeResult =
  | {
      kind: 'continue';
      output: Record<string, unknown>;
      branch?: boolean;
      vars?: Record<string, unknown>;
      /** Keys a message left out of itself, so the record says which even when nothing left the building. */
      dropped?: readonly string[];
    }
  | { kind: 'wait'; until: Date; output: Record<string, unknown> };

/** A refusal the engine understands: its reason code, and whether trying again could help. */
export class StepFailure extends Error {
  constructor(
    readonly reasonCode: AutomationReason,
    readonly retryable: boolean,
    message: string,
  ) {
    super(message);
  }
}

/**
 * The durable execution engine.
 *
 * A run and every step of it are rows. A tick takes the steps that are due, claims each one with a
 * lease, does the work with no database transaction open, and records the result in a short
 * transaction that also writes the next step. A process that dies leaves a lease behind and the
 * sweeper takes the step back; the idempotency key on the step and on every outbound call is what
 * stops the work being done twice.
 *
 * This core holds what both halves need — the injected collaborators, the paper a step acts on,
 * and the context it acts with. Scheduling and recording outcomes lives in AutomationRunner; the
 * action handlers a node can name live in AutomationActionHandlers; AutomationEngine delegates.
 */
export abstract class AutomationEngineCore {
  protected readonly random: () => number;
  protected readonly now: () => Date;

  constructor(protected readonly deps: AutomationEngineDeps) {
    this.random = deps.random ?? Math.random;
    this.now = deps.now ?? (() => new Date());
  }

  protected get pool(): pg.Pool {
    return this.deps.pool;
  }

  protected get repo(): AutomationEngineStore {
    return this.deps.repo;
  }

  /** Null when the event passes, otherwise the reason it was turned away. */
  /**
   * A run is not created for a paper the account it acts as cannot reach. Refusing only when the action
   * executes leaves the run row behind, and that row names the paper: to anyone reading the runs list it
   * confirms that a paper exists in a factory they have no business in. Nothing is written at all here.
   */
  protected async paperOutOfReach(workflow: WorkflowRow, event: EventRow): Promise<boolean> {
    if (!event.documentId) return false;
    const principal = await this.deps.users.loadPrincipal(this.pool, workflow.actingUserId);
    if (!principal) return true;
    const doc = await this.repo.documentById(this.pool, event.documentId);
    if (!doc) return true;
    if (!hasSiteAccess(principal, doc.siteId)) return true;
    return !mayReadThroughAutomation(principal, {
      siteId: doc.siteId,
      departmentId: doc.departmentId ?? null,
      documentTypeId: doc.docTypeId,
      paperId: doc.id,
    });
  }

  protected matchesTrigger(config: TriggerConfig, event: EventRow, context: AutomationContext, workflow: WorkflowRow): AutomationReason | null {
    if (workflow.siteId && event.siteId && workflow.siteId !== event.siteId) return 'condition_not_met';
    // A webhook belongs to the workflow whose token received it: another workflow listening for webhooks
    // must not wake on a call that was never addressed to it.
    if (config.type === 'webhook') {
      const addressed = context.trigger?.workflowId;
      if (typeof addressed === 'string' && addressed !== workflow.id) return 'webhook_not_for_this_workflow';
    }
    if (config.condition && !evaluateCondition(config.condition, context)) return 'condition_not_met';
    const typeCodes = config.typeCodes ?? [];
    if (typeCodes.length > 0 && !typeCodes.includes(String(context.paper?.typeCode ?? ''))) return 'condition_not_met';
    if (config.type === 'paper_status') {
      const statuses = config.statuses ?? [];
      if (statuses.length > 0 && !statuses.includes(String(context.trigger?.toStatus ?? ''))) return 'condition_not_met';
    }
    if (config.type === 'field_changed') {
      if (config.field && config.field !== String(context.trigger?.field ?? '')) return 'condition_not_met';
    }
    return null;
  }

  /** Writes the first step of a run: the node the trigger points at. */
  protected async startRun(runId: string, version: VersionRow, event: EventRow): Promise<void> {
    const definition = version.definition;
    const triggerNode = definition.nodes.find((n) => n.kind === 'trigger');
    const first = triggerNode ? definition.edges.find((e) => e.from === triggerNode.id && e.when === null) : undefined;
    const cursor: RunCursor = { next: first?.to ?? null, stack: [], vars: {} };
    await this.repo.setRunCursor(this.pool, runId, cursor);
    if (!first) {
      await this.repo.finishRun(this.pool, runId, 'succeeded', null, null);
      return;
    }
    const node = definition.nodes.find((n) => n.id === first.to);
    if (!node) {
      await this.repo.finishRun(this.pool, runId, 'failed', 'node_unknown', `node ${first.to} is not in the definition`);
      return;
    }
    await this.repo.insertStep(this.pool, {
      runId,
      nodeId: node.id,
      nodeKind: node.kind,
      loopIndex: 0,
      idempotencyKey: stepIdempotencyKey({ workflowId: version.workflowId, eventId: event.id, nodeId: node.id, loopIndex: 0 }),
      input: {},
    });
  }

  /** The paper an action works on: the one that triggered the run, or the one an earlier step created. */
  protected async paperFor(
    target: 'trigger_paper' | 'created_paper',
    args: { run: RunRow; event: EventRow; context: AutomationContext },
    tx?: pg.PoolClient,
  ) {
    const id = target === 'created_paper' ? String(args.run.cursor.vars?.createdPaperId ?? '') : String(args.event.documentId ?? '');
    if (!id) throw new StepFailure('paper_not_found', false, target === 'created_paper' ? 'no paper has been created by this run yet' : 'the trigger carried no paper');
    const doc = await this.repo.documentById(tx ?? this.pool, id, !!tx);
    if (!doc) throw new StepFailure('paper_not_found', false, `paper ${id} does not exist`);
    return doc;
  }

  /**
   * The context a step runs on, with the paper read through the acting account's own rules: a field the
   * account may not see is absent from the body, so a template cannot render it and an outbound call
   * cannot carry it. The screen, the API, the print sheet and the automation body answer to one rule.
   */
  protected async contextFor(run: RunRow, event: EventRow, principal: Principal): Promise<AutomationContext> {
    const base = this.contextOf(event, run);
    const paper = base.paper;
    const paperId = String(paper?.id ?? '');
    if (!paperId) return base;
    const doc = await this.repo.documentById(this.pool, paperId);
    if (!doc) return base;
    const scope = {
      siteId: doc.siteId,
      departmentId: doc.departmentId ?? null,
      documentTypeId: doc.docTypeId,
      paperId,
      // The paper travels with the question, so a field rule whose condition reads the amount, the
      // status, the stage or the writer is decided rather than quietly never matching.
      paper: {
        id: paperId,
        siteId: doc.siteId,
        departmentId: doc.departmentId ?? null,
        documentTypeId: doc.docTypeId,
        status: doc.status,
        creatorId: doc.creatorId,
        amount: doc.amount === null || doc.amount === undefined ? null : Number(doc.amount),
        stepNo: doc.currentStep ?? null,
      },
    };
    if (!mayReadThroughAutomation(principal, scope)) {
      throw new StepFailure('automation_read_refused', false, 'the account this workflow acts as may not read this paper through automation');
    }
    const fields = Object.keys((paper?.fields ?? {}) as Record<string, unknown>);
    const filtered = automationBody(paper as unknown as Record<string, unknown>, {
      visibleFields: visibleFieldKeys(principal, scope, fields),
      amountVisible: maySeeAmount(principal, scope),
    });
    return { ...base, paper: filtered as AutomationContext['paper'] };
  }

  protected contextOf(event: EventRow, run: RunRow | null): AutomationContext {
    const payload = (event.payload ?? {}) as { paper?: Record<string, unknown> | null; trigger?: Record<string, unknown>; event?: Record<string, unknown> };
    return {
      ...(payload.paper ? { paper: payload.paper as AutomationContext['paper'] } : {}),
      trigger: payload.trigger ?? {},
      event: payload.event ?? {},
      run: { vars: run?.cursor.vars ?? {} },
    };
  }
}

export function triggerOfVersion(version: VersionRow): { node: DefinitionNode; config: TriggerConfig } | null {
  const node = version.definition.nodes.find((n) => n.kind === 'trigger');
  if (!node) return null;
  const parsed = triggerConfigSchema.safeParse(node.config);
  return parsed.success ? { node, config: parsed.data } : null;
}

/** The webhook action writes its own attempt row, richer than the generic one. */
export function recordsOwnAttempt(node: DefinitionNode): boolean {
  return node.kind === 'action' && actionNameOf(node) === 'webhook';
}

export function actionNameOf(node: DefinitionNode): string {
  const action = (node.config as { action?: unknown }).action;
  return typeof action === 'string' ? action : 'unknown';
}

export function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

/** Turns the product's refusal into the engine's own reason, keeping its sentence. */
export function refusal(err: unknown, reasonCode: AutomationReason): StepFailure {
  if (err instanceof AppError) {
    if (err.code === 'forbidden' || err.code === 'unauthorized') return new StepFailure('acting_account_not_allowed', false, err.message);
    if (err.code === 'not_found') return new StepFailure('paper_not_found', false, err.message);
    return new StepFailure(reasonCode, false, err.message);
  }
  if (isTransient(err)) return new StepFailure(reasonCode, true, messageOf(err));
  return new StepFailure(reasonCode, false, messageOf(err));
}

/** A database error worth trying again: a serialization failure, a deadlock, a lost connection. */
export function isTransient(err: unknown): boolean {
  const code = typeof err === 'object' && err !== null ? (err as { code?: string }).code : undefined;
  return code === '40001' || code === '40P01' || code === '08006' || code === '08003' || code === '57P01' || code === '53300';
}
