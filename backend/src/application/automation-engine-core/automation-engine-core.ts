import type pg from 'pg';
import type { Principal } from '../../domain/authorization.js';
import { hasSiteAccess } from '../../domain/authorization.js';
import { stepIdempotencyKey, type AutomationReason, type RetryPolicy } from '../../domain/automation-policy.js';
import { type TriggerConfig } from '../../domain/automation-definition.js';
import type { PaperRef } from '../../domain/automation-definition/definition-schema.js';
import { evaluateCondition, type AutomationContext } from '../../domain/automation-condition.js';
import { paperView, typeFieldKeysOf } from './paper-context.js';
import { automationBody, mayReadThroughAutomation, maySeeAmount, visibleFieldKeys } from '../../domain/rules/fields.js';
import type { EventRow, RunCursor, RunRow, VersionRow, WorkflowRow } from '../../infrastructure/repositories/automation-repository.js';
import type { AutomationEngineStore } from '../automation-ports.js';
import type { DocumentLifecycleService } from '../document-lifecycle-service.js';
import type { DocumentActionsService } from '../document-actions-service.js';
import type { NotificationRepository } from '../../infrastructure/repositories/notification-repository.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { UserRepository } from '../../infrastructure/repositories/user-repository.js';
import type { IntegrationSecret } from '../../infrastructure/security/integration-secret.js';
import type { Logger } from '../ports.js';
import type { DestinationGate } from '../outbound-destination-service.js';
import { StepFailure } from './step-results-and-failures.js';

export abstract class AutomationEngineCore {
 readonly random: () => number;
 readonly now: () => Date;
constructor( readonly deps: AutomationEngineDeps) {
    this.random = deps.random ?? Math.random;
    this.now = deps.now ?? (() => new Date());
  }
 get pool(): pg.Pool {
    return this.deps.pool;
  }
 get repo(): AutomationEngineStore {
    return this.deps.repo;
  }
 async paperOutOfReach(workflow: WorkflowRow, event: EventRow): Promise<boolean> {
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
 matchesTrigger(config: TriggerConfig, event: EventRow, context: AutomationContext, workflow: WorkflowRow): AutomationReason | null {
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
 async startRun(runId: string, version: VersionRow, event: EventRow): Promise<void> {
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
 async paperFor(
    target: 'trigger_paper' | 'created_paper' | PaperRef,
    args: { run: RunRow; event: EventRow; context: AutomationContext },
    tx?: pg.PoolClient,
  ) {
    // His template model: the paper in THIS run by default, an upstream node's output, or a fixed paper
    // the config labels as fixed. The two old strings keep their meaning for boards already saved.
    const vars = (args.run.cursor.vars ?? {}) as { createdPaperId?: string; papers?: Record<string, string> };
    const id = typeof target === 'string'
      ? (target === 'created_paper' ? String(vars.createdPaperId ?? '') : String(args.run.documentId ?? args.event.documentId ?? ''))
      : target.ref === 'run_paper'
        ? String(args.run.documentId ?? args.event.documentId ?? '')
        : target.ref === 'node'
          ? String(vars.papers?.[target.nodeId] ?? '')
          : target.documentId;
    const why = typeof target === 'string'
      ? (target === 'created_paper' ? 'no paper has been created by this run yet' : 'the trigger carried no paper')
      : target.ref === 'node' ? `the node ${target.nodeId} has produced no paper in this run` : 'there is no paper in this run';
    if (!id) throw new StepFailure('paper_not_found', false, why);
    const doc = await this.repo.documentById(tx ?? this.pool, id, !!tx);
    if (!doc) throw new StepFailure('paper_not_found', false, `paper ${id} does not exist`);
    return doc;
  }
 async contextFor(run: RunRow, event: EventRow, principal: Principal): Promise<AutomationContext> {
    const base = this.contextOf(event, run);
    // The paper a run is about is the one the event carried, and for a run the event named no paper for,
    // the one the run itself stands for - read again on every step, so a wait sees the paper as it is now.
    const paper = base.paper;
    const paperId = String(paper?.id ?? run.documentId ?? '');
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
    const amountVisible = maySeeAmount(principal, scope);
    const source = paper ?? { id: paperId, fields: doc.payload };
    const fields = Object.keys((paper?.fields ?? doc.payload) as {[key: string]: unknown});
    const filtered = automationBody(source as unknown as {[key: string]: unknown}, { visibleFields: visibleFieldKeys(principal, scope, fields), amountVisible });
    const type = await this.repo.documentTypeById(this.pool, doc.docTypeId);
    return { ...base, paper: paperView(doc, filtered, amountVisible, typeFieldKeysOf(type?.formSchema)) };
  }
 contextOf(event: EventRow, run: RunRow | null): AutomationContext {
    const payload = (event.payload ?? {}) as { paper?: {[key: string]: unknown} | null; trigger?: {[key: string]: unknown}; event?: {[key: string]: unknown} };
    return {
      ...(payload.paper ? { paper: payload.paper as AutomationContext['paper'] } : {}),
      trigger: payload.trigger ?? {},
      event: payload.event ?? {},
      run: { vars: run?.cursor.vars ?? {} },
    };
  }
}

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
  /** The SSRF destination registry gate, from the composition root. */
  readonly destinations: DestinationGate;
}

export interface TickResult {
  recovered: number;
  woken: number;
  expanded: number;
  executed: number;
  dead: number;
}
