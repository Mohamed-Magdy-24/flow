import type pg from 'pg';
import { withTransaction } from '../infrastructure/db/pool.js';
import { AppError, forbidden, notFound, conflict } from '../shared/errors.js';
import { can } from '../domain/capabilities.js';
import type { Principal } from '../domain/authorization.js';
import {
  AUTOMATION_LIMITS,
  WITHHELD_TEXT,
  backoffDelayMs,
  stepIdempotencyKey,
  type AutomationReason,
  type AutomationVia,
  type RetryPolicy,
} from '../domain/automation-policy.js';
import {
  actionConfigSchema,
  loopConfigSchema,
  triggerConfigSchema,
  waitConfigSchema,
  type AutomationDefinition,
  type DefinitionNode,
  type TriggerConfig,
} from '../domain/automation-definition.js';
import { droppedTemplateKeys, evaluateCondition, renderJson, renderText, renderTextMarking, resolvePath, type AutomationContext } from '../domain/automation-condition.js';
import { assertFieldsEditable, automationBody, mayReadThroughAutomation, maySeeAmount, visibleFieldKeys } from '../domain/rules/fields.js';
import * as documentState from '../domain/document-state.js';
import { hasSiteAccess } from '../domain/authorization.js';
import { buildPayloadValidator } from '../domain/form-schema.js';
import type {
  AutomationRepository,
  EventRow,
  RunCursor,
  RunRow,
  StepRow,
  VersionRow,
  WorkflowRow,
} from '../infrastructure/repositories/automation-repository.js';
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
  readonly repo: AutomationRepository;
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

type NodeResult =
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
class StepFailure extends Error {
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
 */
/**
 * The fields a paper is approved on: what an approver reads and signs. An automation may set them while
 * the paper is a draft, never after - and a rule may still forbid them at any time.
 */
const APPROVAL_CONTENT_FIELDS = new Set(['amount', 'currency', 'summary']);

export class AutomationEngine {
  private readonly random: () => number;
  private readonly now: () => Date;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly deps: AutomationEngineDeps) {
    this.random = deps.random ?? Math.random;
    this.now = deps.now ?? (() => new Date());
    this.fetchImpl = deps.fetchImpl ?? fetch;
  }

  private get pool(): pg.Pool {
    return this.deps.pool;
  }

  private get repo(): AutomationRepository {
    return this.deps.repo;
  }

  /** One pass of the engine. Called under the cluster-wide lock, so two replicas never tick together. */
  async tick(): Promise<TickResult> {
    const recovered = await this.repo.reclaimStaleSteps(this.pool);
    for (const stepId of recovered) {
      this.deps.log.warn({ stepId, reasonCode: 'stale_lease_recovered' }, 'a step whose process stopped was taken back');
    }
    const woken = await this.repo.claimDueWaits(this.pool, this.deps.config.leaseSeconds);
    for (const wait of woken) await this.completeWait(wait.id);
    const expanded = await this.expandEvents(this.deps.config.batch);
    const ready = await this.repo.readySteps(this.pool, this.deps.config.batch);
    let executed = 0;
    let dead = 0;
    for (const stepId of ready) {
      const outcome = await this.executeStep(stepId);
      if (outcome === 'succeeded' || outcome === 'waiting' || outcome === 'failed') executed += 1;
      if (outcome === 'dead') dead += 1;
    }
    return { recovered: recovered.length, woken: woken.length, expanded, executed, dead };
  }

  // ---------------------------------------------------------------- expanding an event into runs

  /**
   * Turns pending events into runs, one per workflow that hears the type. The delivery row is the
   * guard: an event already handed to a workflow is not handed to it twice.
   */
  async expandEvents(limit = 20): Promise<number> {
    const events = await this.repo.pendingEvents(this.pool, limit);
    let created = 0;
    for (const event of events) {
      if (!(await this.repo.claimEvent(this.pool, event.id))) continue;
      const subscribers = await this.repo.subscribers(this.pool, event.type);
      let ran = 0;
      let filtered = 0;
      for (const subscriber of subscribers) {
        const version = await this.repo.version(this.pool, subscriber.versionId);
        if (!version) continue;
        const workflow = await this.repo.workflow(this.pool, subscriber.workflowId);
        if (!workflow || workflow.archivedAt) continue;
        const trigger = triggerOfVersion(version);
        if (!trigger) continue;
        const context = this.contextOf(event, null);
        const decision = this.matchesTrigger(trigger.config, event, context, workflow);
        if (decision !== null) {
          await this.repo.recordDelivery(this.pool, {
            eventId: event.id,
            workflowId: workflow.id,
            outcome: 'filtered',
            reasonCode: decision,
            runId: null,
          });
          filtered += 1;
          this.deps.log.info({ eventId: event.id, workflowId: workflow.id, type: event.type, reasonCode: decision }, 'event did not match the trigger of this workflow');
          continue;
        }
        if (await this.paperOutOfReach(workflow, event)) {
          await this.repo.recordDelivery(this.pool, {
            eventId: event.id,
            workflowId: workflow.id,
            outcome: 'filtered',
            reasonCode: 'paper_out_of_reach',
            runId: null,
          });
          filtered += 1;
          this.deps.log.info({ eventId: event.id, workflowId: workflow.id, reasonCode: 'paper_out_of_reach' }, 'the paper is out of reach for the account this workflow acts as, so no run was created');
          continue;
        }
        const runId = await this.repo.insertRun(this.pool, {
          workflowId: workflow.id,
          versionId: version.id,
          eventId: event.id,
          documentId: event.documentId,
          depth: 0,
          parentRunId: null,
        });
        if (!runId) continue;
        await this.repo.recordDelivery(this.pool, { eventId: event.id, workflowId: workflow.id, outcome: 'run', reasonCode: null, runId });
        await this.startRun(runId, version, event);
        created += 1;
        ran += 1;
      }
      await this.repo.closeEvent(this.pool, event.id, ran > 0 ? 'done' : filtered > 0 ? 'filtered' : 'done', ran > 0 ? null : 'condition_not_met');
    }
    return created;
  }

  /** Null when the event passes, otherwise the reason it was turned away. */
  /**
   * A run is not created for a paper the account it acts as cannot reach. Refusing only when the action
   * executes leaves the run row behind, and that row names the paper: to anyone reading the runs list it
   * confirms that a paper exists in a factory they have no business in. Nothing is written at all here.
   */
  private async paperOutOfReach(workflow: WorkflowRow, event: EventRow): Promise<boolean> {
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

  private matchesTrigger(config: TriggerConfig, event: EventRow, context: AutomationContext, workflow: WorkflowRow): AutomationReason | null {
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
  private async startRun(runId: string, version: VersionRow, event: EventRow): Promise<void> {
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

  // ---------------------------------------------------------------- executing a step

  async executeStep(stepId: string): Promise<'succeeded' | 'waiting' | 'failed' | 'dead' | 'skipped' | 'cancelled'> {
    const step = await this.repo.claimStep(this.pool, stepId, this.deps.config.leaseSeconds);
    if (!step) return 'skipped';
    const startedAt = this.now();
    let run: RunRow | null = null;
    let node: DefinitionNode | null = null;
    try {
      run = await this.repo.run(this.pool, step.runId);
      if (!run) {
        await this.repo.cancelStep(this.pool, step.id);
        return 'skipped';
      }
      if (run.cancelRequestedAt) {
        await this.finishCancelled(run, step);
        return 'cancelled';
      }
      if (run.status === 'succeeded' || run.status === 'failed' || run.status === 'cancelled') {
        await this.repo.cancelStep(this.pool, step.id);
        return 'skipped';
      }
      const version = await this.repo.version(this.pool, run.versionId);
      if (!version) throw new StepFailure('version_not_published', false, 'the version this run started on is gone');
      const workflow = await this.repo.workflow(this.pool, run.workflowId);
      if (!workflow || workflow.archivedAt) throw new StepFailure('workflow_archived', false, 'the workflow is archived');
      node = version.definition.nodes.find((n) => n.id === step.nodeId) ?? null;
      if (!node) throw new StepFailure('node_unknown', false, `node ${step.nodeId} is not in version ${version.versionNo}`);
      const principal = await this.deps.users.loadPrincipal(this.pool, workflow.actingUserId);
      if (!principal) {
        throw new StepFailure('acting_account_unavailable', false, 'the account this workflow acts as is disabled, suspended or gone');
      }
      const event = await this.repo.event(this.pool, run.eventId);
      if (!event) throw new StepFailure('internal_error', false, 'the event this run belongs to is gone');
      const context = await this.contextFor(run, event, principal);
      const result = await this.performNode({ node, run, workflow, version, principal, step, context, event });

      if (result.kind === 'wait') {
        const durationMs = this.now().getTime() - startedAt.getTime();
        await this.repo.recordAttempt(this.pool, {
          stepId: step.id,
          outcome: 'succeeded',
          request: { node: node.id, kind: 'wait', until: result.until.toISOString() },
          responseStatus: null,
          responseBody: null,
          error: null,
          reasonCode: null,
          startedAt,
          durationMs,
        });
        await this.repo.waitStep(this.pool, { id: step.id, until: result.until, durationMs, output: result.output });
        await this.repo.setRunStatus(this.pool, run.id, 'waiting');
        return 'waiting';
      }

      // The outbound call records its own attempt, with what it sent and what came back; every other
      // action records one line here.
      if (node.kind === 'action' && !recordsOwnAttempt(node)) {
        await this.repo.recordAttempt(this.pool, {
          stepId: step.id,
          outcome: 'succeeded',
          request: { node: node.id, action: actionNameOf(node) },
          droppedFields: result.kind === 'continue' ? result.dropped : undefined,
          responseStatus: null,
          responseBody: null,
          error: null,
          reasonCode: null,
          startedAt,
          durationMs: this.now().getTime() - startedAt.getTime(),
        });
      }
      await this.recordSuccess({ step, run, node, version, result, startedAt });
      return 'succeeded';
    } catch (err) {
      return this.recordFailure({ step, run, node, err, startedAt });
    }
  }

  private async performNode(args: {
    node: DefinitionNode;
    run: RunRow;
    workflow: WorkflowRow;
    version: VersionRow;
    principal: Principal;
    step: StepRow;
    context: AutomationContext;
    event: EventRow;
  }): Promise<NodeResult> {
    const { node, context } = args;
    switch (node.kind) {
      case 'condition': {
        const condition = (node.config as { condition?: unknown }).condition;
        const passed = evaluateCondition(condition as never, context);
        return { kind: 'continue', branch: passed, output: { branch: passed ? 'true' : 'false' } };
      }
      case 'loop': {
        const config = loopConfigSchema.safeParse(node.config);
        if (!config.success) throw new StepFailure('loop_unbounded', false, 'the loop is not configured');
        const items = resolvePath(context, config.data.items);
        if (!Array.isArray(items)) throw new StepFailure('field_unknown', false, `${config.data.items} is not a list`);
        if (items.length > config.data.maxIterations) {
          throw new StepFailure('loop_limit_reached', false, `${items.length} items, the loop is bounded at ${config.data.maxIterations}`);
        }
        return { kind: 'continue', output: { count: items.length, items: config.data.items } };
      }
      case 'wait': {
        const config = waitConfigSchema.safeParse(node.config);
        if (!config.success) throw new StepFailure('definition_invalid', false, 'the wait is not configured');
        const now = this.now();
        let until: Date;
        if (config.data.kind === 'duration') {
          until = new Date(now.getTime() + (config.data.seconds ?? 0) * 1000);
        } else {
          const parsed = Date.parse(renderText(config.data.at ?? '', context));
          if (!Number.isFinite(parsed)) throw new StepFailure('definition_invalid', false, 'the time the wait names could not be read');
          until = new Date(parsed);
        }
        if (until.getTime() - now.getTime() > AUTOMATION_LIMITS.maxWaitSeconds * 1000) {
          throw new StepFailure('wait_too_long', false, 'the wait is longer than the engine allows');
        }
        if (until.getTime() <= now.getTime()) return { kind: 'continue', output: { waitedUntil: until.toISOString() } };
        return { kind: 'wait', until, output: { waitedUntil: until.toISOString() } };
      }
      case 'end':
        return { kind: 'continue', output: {} };
      case 'action':
        return this.performAction(args);
      default:
        throw new StepFailure('node_unknown', false, `node kind ${node.kind} cannot run`);
    }
  }

  private async performAction(args: {
    node: DefinitionNode;
    run: RunRow;
    workflow: WorkflowRow;
    version: VersionRow;
    principal: Principal;
    step: StepRow;
    context: AutomationContext;
    event: EventRow;
  }): Promise<NodeResult> {
    const parsed = actionConfigSchema.safeParse(args.node.config);
    if (!parsed.success) throw new StepFailure('action_unknown', false, `the action on node ${args.node.id} is not configured`);
    const config = parsed.data;
    switch (config.action) {
      case 'create_paper':
        return this.createPaper(args, config);
      case 'set_field':
        return this.setField(args, config);
      case 'assign_stage':
        return this.assignStage(args, config);
      case 'decide':
        return this.decide(args, config);
      case 'webhook':
        return this.callWebhook(args, config);
      case 'notify':
        return this.notify(args, config);
      case 'start_workflow':
        return this.startWorkflow(args, config);
    }
  }

  private async createPaper(
    args: { run: RunRow; principal: Principal; step: StepRow; context: AutomationContext; event: EventRow },
    config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'create_paper' }>,
  ): Promise<NodeResult> {
    const type = await this.repo.documentTypeByCode(this.pool, config.typeCode);
    if (!type) throw new StepFailure('type_unknown', false, `document type ${config.typeCode} does not exist`);
    const siteId = config.siteFrom === 'trigger' ? String(args.context.paper?.siteId ?? '') : String(config.siteId ?? '');
    if (!siteId) throw new StepFailure('definition_invalid', false, 'the new paper has no factory');
    const creatorId =
      config.creatorFrom === 'trigger_actor'
        ? String(args.event.actorId ?? '')
        : config.creatorFrom === 'fixed'
          ? String(config.creatorId ?? '')
          : args.principal.id;
    if (!creatorId) throw new StepFailure('account_unknown', false, 'the trigger carried no account to raise the paper for');
    const payload: Record<string, unknown> = {};
    for (const [key, template] of Object.entries(config.values)) payload[key] = renderText(template, args.context);
    const amount = config.amount ? renderText(config.amount, args.context).trim() : '';
    const currency = config.currency ? renderText(config.currency, args.context).trim() : '';

    // A step that re-runs after a crash finds the paper it already raised instead of raising a second.
    let documentId = await this.repo.documentOfStep(this.pool, args.step.id);
    if (!documentId) {
      try {
        const doc = await this.deps.lifecycle.createDraft(args.principal, {
          typeCode: config.typeCode,
          siteId,
          summary: renderText(config.summary, args.context).slice(0, 200) || type.code,
          amount: amount === '' ? null : amount,
          currency: currency === '' ? null : currency,
          payload,
          ...(creatorId !== args.principal.id ? { onBehalfOfId: creatorId } : {}),
          automationStepId: args.step.id,
        });
        documentId = doc.id;
      } catch (err) {
        if (isUniqueViolation(err)) documentId = await this.repo.documentOfStep(this.pool, args.step.id);
        else throw refusal(err, 'paper_create_refused');
      }
    }
    if (!documentId) throw new StepFailure('paper_create_refused', false, 'the paper was not created');
    // The run stands for the paper from the moment it exists, not from the moment the step finishes:
    // if the submit below is refused, the paper is real, and the failure notice has to be able to name
    // it and reach the person who triggered the automation.
    await this.repo.setRunDocument(this.pool, args.run.id, documentId);
    if (config.submit) {
      const doc = await this.repo.documentById(this.pool, documentId);
      if (doc && doc.status === 'DRAFT') {
        try {
          await this.deps.lifecycle.submit(args.principal, documentId, doc.version);
        } catch (err) {
          // The paper exists, carries a number and stays on the run: what was refused is the sending,
          // not the creation, and a notice that says "the paper could not be created" sends the person
          // looking for a paper that is sitting in their drafts.
          throw refusal(err, 'paper_submit_refused');
        }
      }
    }
    return { kind: 'continue', output: { paperId: documentId, submitted: config.submit }, vars: { createdPaperId: documentId } };
  }

  private async setField(
    args: { run: RunRow; principal: Principal; step: StepRow; context: AutomationContext; event: EventRow },
    config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'set_field' }>,
  ): Promise<NodeResult> {
    const doc = await this.paperFor(config.target, args);
    const type = await this.repo.documentTypeById(this.pool, doc.docTypeId);
    const value = renderText(config.value, args.context);
    // An automation is the system moving the paper, not a person with a role: the acting account's role
    // decides nothing about whether a field may be written. What a field genuinely cannot do is change
    // once the paper is closed - the content of an approved, paid or cancelled paper is what was
    // approved, paid or cancelled - or once this revision has been signed, because the mark is on the
    // words that were there. Everything else an ordinary field on a paper the workflow is acting on is
    // writable, including while it is in review: that is the whole point of a workflow on
    // paper_submitted, whose paper is always in review when it runs.
    const closed = doc.status === 'APPROVED' || doc.status === 'PAID' || doc.status === 'CANCELLED';
    const signed = await this.repo.hasSignatureOnRevision(this.pool, doc.id, doc.revision);
    if (closed || signed) {
      throw new StepFailure(
        'field_not_writable_in_state',
        false,
        signed ? `the paper has been signed on this revision, so its fields cannot change` : `the paper is ${doc.status}, so its fields cannot change`,
      );
    }
    // What the paper is approved on is not a workflow's to change once it has left draft. An automation
    // that could rewrite the amount while the paper waits at the CFO's stage would have the CFO
    // approve something they never read, which is the harm the guard exists for; a person who needs to
    // change it edits the paper or returns it. An ordinary field the node names - a purpose, a note,
    // the workflow's own bookkeeping - is writable at any open state, which is what a workflow on
    // paper_submitted is for.
    if (doc.status !== 'DRAFT' && APPROVAL_CONTENT_FIELDS.has(config.field)) {
      throw new StepFailure(
        'field_not_writable_in_state',
        false,
        `${config.field} is what the paper is approved on, and the paper has left draft`,
      );
    }
    const scope = {
      siteId: doc.siteId,
      departmentId: doc.departmentId ?? null,
      documentTypeId: doc.docTypeId,
      paperId: doc.id,
      paper: {
        id: doc.id,
        siteId: doc.siteId,
        departmentId: doc.departmentId ?? null,
        documentTypeId: doc.docTypeId,
        status: doc.status,
        creatorId: doc.creatorId,
        amount: doc.amount === null || doc.amount === undefined ? null : Number(doc.amount),
        stepNo: doc.currentStep ?? null,
      },
    };
    try {
      assertFieldsEditable(args.principal, scope, [config.field]);
    } catch (err) {
      const why = err instanceof AppError ? err.message : 'a rule forbids this field';
      throw new StepFailure('field_refused_by_rule', false, `${config.field} may not be written: ${why}`);
    }
    if (config.field === 'amount' || config.field === 'summary' || config.field === 'currency') {
      await withTransaction(this.pool, async (tx) => {
        await this.repo.updateDocumentContent(tx, {
          id: doc.id,
          ...(config.field === 'amount' ? { amount: value === '' ? null : value } : {}),
          ...(config.field === 'currency' ? { currency: value === '' ? null : value } : {}),
          ...(config.field === 'summary' ? { summary: value } : {}),
        });
        await this.deps.audit.append(tx, {
          actorId: args.principal.id,
          entity: 'document',
          entityId: doc.id,
          action: 'automation_set_field',
          before: { field: config.field },
          after: { value, automation: { workflowId: args.run.workflowId, runId: args.run.id, stepId: args.step.id } },
        });
      });
      return { kind: 'continue', output: { paperId: doc.id, field: config.field } };
    }
    const schema = (type?.formSchema ?? { amountRequired: false, fields: [] }) as { amountRequired: boolean; fields: { key: string; type: string }[] };
    const field = (schema.fields ?? []).find((f) => f.key === config.field);
    if (!field) throw new StepFailure('field_unknown', false, `document type ${type?.code ?? doc.docTypeId} has no field ${config.field}`);
    const coerced = field.type === 'number' ? Number(value.replace(/,/g, '')) : value;
    const payload = { ...doc.payload, [config.field]: coerced };
    const validator = buildPayloadValidator(schema as never);
    if (!validator.safeParse(payload).success) throw new StepFailure('payload_invalid', false, `${config.field} does not accept that value`);
    await withTransaction(this.pool, async (tx) => {
      await this.repo.updateDocumentContent(tx, { id: doc.id, payload });
      await this.deps.audit.append(tx, {
        actorId: args.principal.id,
        entity: 'document',
        entityId: doc.id,
        action: 'automation_set_field',
        before: { field: config.field, value: doc.payload[config.field] ?? null },
        after: { value: coerced, automation: { workflowId: args.run.workflowId, runId: args.run.id, stepId: args.step.id } },
      });
    });
    return { kind: 'continue', output: { paperId: doc.id, field: config.field } };
  }

  private async assignStage(
    args: { run: RunRow; principal: Principal; step: StepRow; context: AutomationContext; event: EventRow },
    config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'assign_stage' }>,
  ): Promise<NodeResult> {
    const doc = await this.paperFor(config.target, args);
    if (doc.status !== 'IN_REVIEW') throw new StepFailure('step_not_open', false, `the paper is ${doc.status}, so no stage is open`);
    const toUserId = config.toUserId ?? (config.toRole ? await this.repo.firstAccountWithRole(this.pool, config.toRole, doc.siteId) : null);
    if (!toUserId) throw new StepFailure('account_unknown', false, 'no active account holds that role in this factory');
    try {
      await this.deps.actions.reassign(args.principal, doc.id, doc.version, toUserId);
    } catch (err) {
      throw refusal(err, 'assignment_refused');
    }
    return { kind: 'continue', output: { paperId: doc.id, toUserId } };
  }

  private async decide(
    args: { run: RunRow; principal: Principal; step: StepRow; context: AutomationContext; event: EventRow },
    config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'decide' }>,
  ): Promise<NodeResult> {
    const doc = await this.paperFor(config.target, args);
    if (doc.status !== 'IN_REVIEW' || doc.currentStep === null) {
      throw new StepFailure('paper_not_decidable', false, `the paper is ${doc.status}, so there is no stage to decide`);
    }
    const via: AutomationVia = { workflowId: args.run.workflowId, runId: args.run.id, stepId: args.step.id };
    try {
      if (config.decision === 'approve') {
        await this.deps.lifecycle.approve(args.principal, doc.id, doc.version, null, via);
      } else {
        await this.deps.lifecycle.returnDocument(args.principal, doc.id, doc.version, renderText(config.comment ?? '', args.context), undefined, via);
      }
    } catch (err) {
      throw refusal(err, 'paper_not_decidable');
    }
    return { kind: 'continue', output: { paperId: doc.id, decision: config.decision, step: doc.currentStep } };
  }

  private async callWebhook(
    args: { run: RunRow; step: StepRow; context: AutomationContext },
    config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'webhook' }>,
  ): Promise<NodeResult> {
    const url = renderText(config.url, args.context);
    const body = renderJson(config.body, args.context);
    // What the body did not carry, by name: a hidden field makes a smaller body, and a smaller body has
    // to say what it left out or an outside system receives an order with no amount and no complaint.
    const droppedFields = droppedTemplateKeys(config.body, args.context);
    const headers: Record<string, string> = { 'content-type': 'application/json', ...config.headers, 'idempotency-key': args.step.idempotencyKey };
    const secret = this.deps.secrets.open(config.secret ?? null);
    if (secret) headers.authorization = `Bearer ${secret}`;
    const timeoutMs = config.timeoutMs ?? this.deps.config.httpTimeoutMs;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = this.now();
    try {
      const response = await this.fetchImpl(url, { method: config.method, headers, body: JSON.stringify(body), signal: controller.signal });
      const text = await response.text().catch(() => '');
      const durationMs = this.now().getTime() - startedAt.getTime();
      await this.repo.recordAttempt(this.pool, {
        stepId: args.step.id,
        outcome: response.ok ? 'succeeded' : response.status >= 500 ? 'failed' : 'refused',
        request: { method: config.method, url, body },
        droppedFields,
        responseStatus: response.status,
        responseBody: text,
        error: response.ok ? null : `HTTP ${response.status}`,
        reasonCode: response.ok ? null : 'outbound_http_error',
        startedAt,
        durationMs,
      });
      if (!response.ok) throw new StepFailure('outbound_http_error', response.status >= 500, `HTTP ${response.status}: ${text.slice(0, 300)}`);
      return { kind: 'continue', output: { status: response.status, url } };
    } catch (err) {
      if (err instanceof StepFailure) throw err;
      const timedOut = controller.signal.aborted;
      const reasonCode: AutomationReason = timedOut ? 'outbound_timeout' : 'outbound_network_error';
      const durationMs = this.now().getTime() - startedAt.getTime();
      await this.repo.recordAttempt(this.pool, {
        stepId: args.step.id,
        outcome: timedOut ? 'timeout' : 'failed',
        request: { method: config.method, url, body },
        droppedFields,
        responseStatus: null,
        responseBody: null,
        error: messageOf(err),
        reasonCode,
        startedAt,
        durationMs,
      });
      throw new StepFailure(reasonCode, true, messageOf(err));
    } finally {
      clearTimeout(timer);
    }
  }

  private async notify(
    args: { run: RunRow; workflow: WorkflowRow; principal: Principal; context: AutomationContext; event: EventRow },
    config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'notify' }>,
  ): Promise<NodeResult> {
    const paperId = args.run.documentId;
    // A paper this run raised is the run's own paper: it has no trigger paper, so the creator and the
    // step holder have to be read from the paper the run created rather than from a trigger that never
    // existed. "Nobody was found to notify" was the engine withholding an answer it already held.
    const createdPaperId = String(args.run.cursor.vars?.createdPaperId ?? '');
    const targetPaperId = paperId ?? (createdPaperId || null);
    const recipients = new Set<string>();
    if (config.audience === 'owner') recipients.add(args.workflow.ownerUserId);
    if (config.audience === 'creator') {
      const fromContext = String(args.context.paper?.creatorId ?? '');
      const creator = fromContext || (createdPaperId ? String((await this.repo.documentById(this.pool, createdPaperId))?.creatorId ?? '') : '');
      if (creator) recipients.add(creator);
    }
    if (config.audience === 'step_holder' && targetPaperId) {
      const holder = await this.repo.currentStepHolder(this.pool, targetPaperId);
      if (holder) recipients.add(holder);
    }
    if (config.audience === 'user' && config.userId) recipients.add(config.userId);
    if (config.audience === 'role' && config.role) {
      for (const id of await this.repo.accountsWithRole(this.pool, config.role, String(args.context.paper?.siteId ?? '') || null)) recipients.add(id);
    }
    if (recipients.size === 0) throw new StepFailure('notification_refused', false, 'nobody was found to notify');
    // A notification names a hidden field with the withheld phrase instead of a blank, and the fields it
    // had to do that for go in the same left-out list the outbound body uses.
    const en = renderTextMarking(`${config.subjectEn}\n${config.bodyEn}`, args.context, WITHHELD_TEXT.en);
    const ar = renderTextMarking(`${config.subjectAr}\n${config.bodyAr}`, args.context, WITHHELD_TEXT.ar);
    const payload = {
      workflowId: args.workflow.id,
      workflowNameEn: args.workflow.nameEn,
      workflowNameAr: args.workflow.nameAr,
      runId: args.run.id,
      subjectEn: en.text.split('\n')[0] ?? '',
      subjectAr: ar.text.split('\n')[0] ?? '',
      bodyEn: en.text.split('\n').slice(1).join('\n'),
      bodyAr: ar.text.split('\n').slice(1).join('\n'),
    };
    await this.deps.notifications.insertMany(
      this.pool,
      [...recipients].map((userId) => ({ userId, documentId: targetPaperId, event: 'automation_notify', payload })),
    );
    return { kind: 'continue', output: { notified: [...recipients] }, dropped: [...new Set([...en.missing, ...ar.missing])] };
  }

  private async startWorkflow(
    args: { run: RunRow; step: StepRow; event: EventRow },
    config: Extract<ReturnType<typeof actionConfigSchema.parse>, { action: 'start_workflow' }>,
  ): Promise<NodeResult> {
    const target = await this.repo.workflow(this.pool, config.workflowId);
    if (!target || target.archivedAt) throw new StepFailure('workflow_unknown', false, 'the workflow this step starts does not exist');
    if (args.run.depth + 1 > this.deps.config.maxDepth) {
      throw new StepFailure('recursion_limit', false, `this would be ${args.run.depth + 1} workflows deep, the limit is ${this.deps.config.maxDepth}`);
    }
    const version = target.currentVersionId ? await this.repo.version(this.pool, target.currentVersionId) : null;
    if (!version) throw new StepFailure('version_not_published', false, 'the workflow it starts has no published version');
    const event = await this.repo.event(this.pool, args.run.eventId);
    if (event && (await this.paperOutOfReach(target, event))) {
      throw new StepFailure('paper_out_of_reach', false, 'the paper is outside the factories the account this workflow acts as can reach');
    }
    const runId = await this.repo.insertRun(this.pool, {
      workflowId: target.id,
      versionId: version.id,
      eventId: args.run.eventId,
      documentId: args.run.documentId,
      depth: args.run.depth + 1,
      parentRunId: args.run.id,
    });
    if (!runId) return { kind: 'continue', output: { started: false, reason: 'this workflow already ran for this event' } };
    await this.startRun(runId, version, args.event);
    return { kind: 'continue', output: { started: true, runId } };
  }

  // ---------------------------------------------------------------- recording a step

  /**
   * Marks the step done and writes the next one, in one short transaction that also holds the run row.
   * The work itself already happened outside any transaction.
   */
  private async recordSuccess(input: { step: StepRow; run: RunRow; node: DefinitionNode; version: VersionRow; result: NodeResult; startedAt: Date }): Promise<void> {
    const { step, node, version, result, startedAt } = input;
    const durationMs = this.now().getTime() - startedAt.getTime();
    await withTransaction(this.pool, async (tx) => {
      const run = await this.repo.lockRun(tx, step.runId);
      if (!run) return;
      if (run.cancelRequestedAt) {
        await this.repo.cancelStep(tx, step.id);
        await this.repo.finishRun(tx, run.id, 'cancelled', 'run_cancelled', null);
        return;
      }
      await this.repo.succeedStep(tx, { id: step.id, output: result.kind === 'continue' ? result.output : null, durationMs });
      const plan = this.nextPlan(version.definition, node, run, result);
      const vars = { ...(run.cursor.vars ?? {}), ...(result.kind === 'continue' ? (result.vars ?? {}) : {}) };
      await this.repo.setRunCursor(tx, run.id, { next: plan.next, stack: plan.stack, vars });
      if (!plan.next) {
        await this.repo.finishRun(tx, run.id, 'succeeded', null, null);
        return;
      }
      const nextNode = version.definition.nodes.find((n) => n.id === plan.next);
      if (!nextNode) {
        await this.repo.finishRun(tx, run.id, 'failed', 'node_unknown', `node ${plan.next} is not in the definition`);
        return;
      }
      await this.repo.insertStep(tx, {
        runId: run.id,
        nodeId: nextNode.id,
        nodeKind: nextNode.kind,
        loopIndex: plan.loopIndex,
        idempotencyKey: stepIdempotencyKey({ workflowId: run.workflowId, eventId: run.eventId, nodeId: nextNode.id, loopIndex: plan.loopIndex }),
        input: {},
      });
      await this.repo.setRunStatus(tx, run.id, 'running');
    });
  }

  /**
   * A wait whose time has come is finished, not started again: the step that held the run is closed and
   * the run moves to the node after it. This is what a duration or a date means once it has passed.
   */
  private async completeWait(stepId: string): Promise<void> {
    const step = await this.repo.step(this.pool, stepId);
    if (!step) return;
    const run = await this.repo.run(this.pool, step.runId);
    if (!run) return;
    const version = await this.repo.version(this.pool, run.versionId);
    const node = version?.definition.nodes.find((n) => n.id === step.nodeId) ?? null;
    if (!version || !node) return;
    await this.recordSuccess({
      step,
      run,
      node,
      version,
      result: { kind: 'continue', output: { waitedUntil: step.waitUntil ? step.waitUntil.toISOString() : null } },
      startedAt: this.now(),
    });
  }

  /** Where the run goes after this node, including the loop frame it is in. */
  private nextPlan(
    definition: AutomationDefinition,
    node: DefinitionNode,
    run: RunRow,
    result: NodeResult,
  ): { next: string | null; stack: { node: string; index: number; count: number }[]; loopIndex: number } {
    const edges = definition.edges;
    const stack = [...(run.cursor.stack ?? [])].map((f) => ({ ...f }));
    const loopIndexOf = () => (stack.length > 0 ? stack[stack.length - 1]!.index : 0);
    let next: string | null = null;
    let loopIndex = loopIndexOf();

    if (node.kind === 'condition') {
      const branch = result.kind === 'continue' ? Boolean(result.branch) : false;
      next = edges.find((e) => e.from === node.id && e.when === (branch ? 'true' : 'false'))?.to ?? null;
    } else if (node.kind === 'loop') {
      const count = Number(result.kind === 'continue' ? (result.output.count ?? 0) : 0);
      if (count === 0) {
        next = edges.find((e) => e.from === node.id && e.when === 'done')?.to ?? null;
      } else {
        const body = edges.find((e) => e.from === node.id && e.when === 'body')?.to ?? null;
        stack.push({ node: node.id, index: 1, count });
        next = body;
        loopIndex = 1;
      }
    } else if (node.kind === 'end') {
      next = null;
    } else {
      const edge = edges.find((e) => e.from === node.id && e.when === null);
      if (!edge) {
        next = null;
      } else if (definition.nodes.some((n) => n.id === edge.to && n.kind === 'loop')) {
        const frame = stack[stack.length - 1];
        if (!frame) throw new StepFailure('loop_unbounded', false, 'a loop body returned to a loop that is not open');
        const loopNode = definition.nodes.find((n) => n.id === frame.node)!;
        if (frame.index < frame.count) {
          frame.index += 1;
          next = edges.find((e) => e.from === loopNode.id && e.when === 'body')?.to ?? null;
          loopIndex = frame.index;
        } else {
          stack.pop();
          next = edges.find((e) => e.from === loopNode.id && e.when === 'done')?.to ?? null;
          loopIndex = stack.length > 0 ? stack[stack.length - 1]!.index : 0;
        }
      } else {
        next = edge.to;
      }
    }
    return { next, stack, loopIndex };
  }

  private async recordFailure(input: { step: StepRow; run: RunRow | null; node: DefinitionNode | null; err: unknown; startedAt: Date }): Promise<'failed' | 'dead'> {
    const { step, run, node } = input;
    const failure = input.err instanceof StepFailure ? input.err : new StepFailure('internal_error', true, messageOf(input.err));
    const attempt = step.attempt;
    const retryable = failure.retryable && attempt < this.deps.config.retry.maxAttempts;
    const durationMs = this.now().getTime() - input.startedAt.getTime();
    const nextAttemptAt = retryable ? new Date(this.now().getTime() + backoffDelayMs(attempt, this.deps.config.retry, this.random)) : null;
    if (node?.kind === 'action' && !recordsOwnAttempt(node)) {
      await this.repo.recordAttempt(this.pool, {
        stepId: step.id,
        outcome: failure.retryable ? 'failed' : 'refused',
        request: { node: node.id, action: actionNameOf(node) },
        responseStatus: null,
        responseBody: null,
        error: failure.message,
        reasonCode: failure.reasonCode,
        startedAt: input.startedAt,
        durationMs,
      });
    }
    await this.repo.failStep(this.pool, {
      id: step.id,
      status: retryable ? 'failed' : 'dead',
      error: failure.message,
      reasonCode: failure.reasonCode,
      nextAttemptAt,
      durationMs,
    });
    this.deps.log.error(
      {
        workflowId: run?.workflowId ?? null,
        runId: run?.id ?? null,
        stepId: step.id,
        nodeId: step.nodeId,
        attempt,
        reasonCode: failure.reasonCode,
        retryable,
        err: failure.message,
      },
      'automation step failed',
    );
    if (!retryable) {
      await this.repo.finishRun(this.pool, step.runId, 'failed', failure.reasonCode, failure.message);
      await this.notifyFailure(step.runId, failure.reasonCode, failure.message);
      return 'dead';
    }
    return 'failed';
  }

  /**
   * The people who have to hear about a run that stopped.
   *
   * The workflow's owner hears about every failure, as before. When the run had already raised a paper,
   * the paper's creator hears too - with the paper's number, the reason and the fix - because a step
   * that half-succeeded must leave the successful half visible and tell a human. A draft nobody is told
   * about is the worse failure: the person who triggered the automation believes it worked.
   */
  private async notifyFailure(runId: string, reasonCode: AutomationReason, detail: string): Promise<void> {
    try {
      const run = await this.repo.run(this.pool, runId);
      if (!run) return;
      const workflow = await this.repo.workflow(this.pool, run.workflowId);
      if (!workflow) return;
      const createdPaperId = String(run.cursor.vars?.createdPaperId ?? '') || String(run.documentId ?? '');
      const raised = createdPaperId ? await this.repo.documentById(this.pool, createdPaperId) : null;
      const payload = {
        workflowId: workflow.id,
        workflowNameEn: workflow.nameEn,
        workflowNameAr: workflow.nameAr,
        runId: run.id,
        reasonCode,
        detail: detail.slice(0, 500),
        ...(raised ? { paperId: raised.id, paperNumber: run.documentNumber ?? raised.number ?? null } : {}),
      };
      const recipients = new Set<string>([workflow.ownerUserId]);
      if (raised?.creatorId) recipients.add(raised.creatorId);
      await this.deps.notifications.insertMany(
        this.pool,
        [...recipients].map((userId) => ({
          userId,
          documentId: raised ? raised.id : run.documentId,
          event: 'automation_run_failed',
          payload,
        })),
      );
    } catch (err) {
      this.deps.log.error({ runId, reasonCode, err: messageOf(err) }, 'the failure notice could not be written');
    }
  }

  private async finishCancelled(run: RunRow, step: StepRow): Promise<void> {
    await this.repo.cancelStep(this.pool, step.id);
    await this.repo.cancelOpenSteps(this.pool, run.id);
    await this.repo.finishRun(this.pool, run.id, 'cancelled', 'run_cancelled', null);
  }

  // ---------------------------------------------------------------- a person's actions

  /** Stops a run. A call already in flight finishes, because it cannot be unsent, and the log says so. */
  async cancel(p: Principal, runId: string): Promise<void> {
    if (!can(p, 'admin.automations')) throw forbidden('Only the CFO, GM or administrator can stop a run');
    const run = await this.repo.run(this.pool, runId);
    if (!run) throw notFound('Run not found');
    if (run.status === 'succeeded' || run.status === 'failed' || run.status === 'cancelled') throw conflict('This run has already finished');
    await this.repo.requestCancel(this.pool, runId, p.id);
    await this.repo.cancelOpenSteps(this.pool, runId);
    await this.repo.finishRun(this.pool, runId, 'cancelled', 'run_cancelled', null);
    await this.deps.audit.append(this.pool, { actorId: p.id, entity: 'automation_run', entityId: runId, action: 'cancel', before: { status: run.status }, after: { status: 'cancelled' } });
    this.deps.log.info({ runId, by: p.id }, 'automation run cancelled');
  }

  /** Puts a dead-lettered step back in the queue with a fresh budget, keeping its history. */
  async replay(p: Principal, stepId: string): Promise<void> {
    if (!can(p, 'admin.automations')) throw forbidden('Only the CFO, GM or administrator can replay a step');
    const step = await this.repo.step(this.pool, stepId);
    if (!step) throw notFound('Step not found');
    if (step.status !== 'dead') throw conflict('Only a step that gave up can be replayed');
    const done = await this.repo.replayStep(this.pool, { id: stepId, by: p.id });
    if (!done) throw conflict('The step could not be replayed');
    await this.repo.reopenRun(this.pool, step.runId);
    await this.deps.audit.append(this.pool, { actorId: p.id, entity: 'automation_step', entityId: stepId, action: 'replay', before: { status: 'dead' }, after: { status: 'pending' } });
    this.deps.log.info({ stepId, runId: step.runId, by: p.id, reasonCode: step.reasonCode }, 'automation step replayed');
  }

  // ---------------------------------------------------------------- reading

  async runDetail(runId: string): Promise<{
    run: RunRow;
    workflow: WorkflowRow | null;
    version: VersionRow | null;
    event: EventRow | null;
    steps: (StepRow & { attempts: unknown[] })[];
    document: { id: string; number: string | null } | null;
    cancelledByName: string | null;
    actorName: string | null;
  }> {
    const run = await this.repo.run(this.pool, runId);
    if (!run) throw notFound('Run not found');
    const [workflow, version, event, steps] = await Promise.all([
      this.repo.workflow(this.pool, run.workflowId),
      this.repo.version(this.pool, run.versionId),
      this.repo.event(this.pool, run.eventId),
      this.repo.stepsOfRun(this.pool, runId),
    ]);
    const withAttempts = [];
    for (const step of steps) withAttempts.push({ ...step, attempts: await this.repo.attemptsOfStep(this.pool, step.id) });
    // The run page answers "which paper", "which account acted" and "who stopped it" from the record
    // itself, so it never has to make the reader hunt for an id.
    const document = run.documentId ? await this.repo.documentById(this.pool, run.documentId) : null;
    const cancelledByName = run.cancelledBy ? await this.repo.userName(this.pool, run.cancelledBy) : null;
    const actorName = workflow ? await this.repo.userName(this.pool, workflow.actingUserId) : null;
    return {
      run,
      workflow,
      version,
      event,
      steps: withAttempts,
      document: document ? { id: document.id, number: document.number } : null,
      cancelledByName,
      actorName,
    };
  }

  /** The paper an action works on: the one that triggered the run, or the one an earlier step created. */
  private async paperFor(
    target: 'trigger_paper' | 'created_paper',
    args: { run: RunRow; event: EventRow; context: AutomationContext },
  ) {
    const id = target === 'created_paper' ? String(args.run.cursor.vars?.createdPaperId ?? '') : String(args.event.documentId ?? '');
    if (!id) throw new StepFailure('paper_not_found', false, target === 'created_paper' ? 'no paper has been created by this run yet' : 'the trigger carried no paper');
    const doc = await this.repo.documentById(this.pool, id);
    if (!doc) throw new StepFailure('paper_not_found', false, `paper ${id} does not exist`);
    return doc;
  }

  /**
   * The context a step runs on, with the paper read through the acting account's own rules: a field the
   * account may not see is absent from the body, so a template cannot render it and an outbound call
   * cannot carry it. The screen, the API, the print sheet and the automation body answer to one rule.
   */
  private async contextFor(run: RunRow, event: EventRow, principal: Principal): Promise<AutomationContext> {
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

  private contextOf(event: EventRow, run: RunRow | null): AutomationContext {
    const payload = (event.payload ?? {}) as { paper?: Record<string, unknown> | null; trigger?: Record<string, unknown>; event?: Record<string, unknown> };
    return {
      ...(payload.paper ? { paper: payload.paper as AutomationContext['paper'] } : {}),
      trigger: payload.trigger ?? {},
      event: payload.event ?? {},
      run: { vars: run?.cursor.vars ?? {} },
    };
  }
}

function triggerOfVersion(version: VersionRow): { node: DefinitionNode; config: TriggerConfig } | null {
  const node = version.definition.nodes.find((n) => n.kind === 'trigger');
  if (!node) return null;
  const parsed = triggerConfigSchema.safeParse(node.config);
  return parsed.success ? { node, config: parsed.data } : null;
}

/** The webhook action writes its own attempt row, richer than the generic one. */
function recordsOwnAttempt(node: DefinitionNode): boolean {
  return node.kind === 'action' && actionNameOf(node) === 'webhook';
}

function actionNameOf(node: DefinitionNode): string {
  const action = (node.config as { action?: unknown }).action;
  return typeof action === 'string' ? action : 'unknown';
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

/** Turns the product's refusal into the engine's own reason, keeping its sentence. */
function refusal(err: unknown, reasonCode: AutomationReason): StepFailure {
  if (err instanceof AppError) {
    if (err.code === 'forbidden' || err.code === 'unauthorized') return new StepFailure('acting_account_not_allowed', false, err.message);
    if (err.code === 'not_found') return new StepFailure('paper_not_found', false, err.message);
    return new StepFailure(reasonCode, false, err.message);
  }
  if (isTransient(err)) return new StepFailure(reasonCode, true, messageOf(err));
  return new StepFailure(reasonCode, false, messageOf(err));
}

/** A database error worth trying again: a serialization failure, a deadlock, a lost connection. */
function isTransient(err: unknown): boolean {
  const code = typeof err === 'object' && err !== null ? (err as { code?: string }).code : undefined;
  return code === '40001' || code === '40P01' || code === '08006' || code === '08003' || code === '57P01' || code === '53300';
}
