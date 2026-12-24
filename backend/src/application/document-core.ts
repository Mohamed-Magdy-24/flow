import type pg from 'pg';
import { AppError, conflict, invalid, notFound } from '../shared/errors.js';
import {
  canActOnBehalf,
  canActOnStep,
  type Principal,
  type StepContext,
} from '../domain/authorization.js';
import { canOnDocumentType, stageDecision } from '../domain/capabilities.js';
import { resolveStageHolderIds, resolveStageHolders } from './stage-holders.js';
import * as state from '../domain/document-state.js';
import { buildPayloadValidator } from '../domain/form-schema.js';
import type { WorkflowDefinition, WorkflowStep } from '../domain/workflow.js';
import { chooseNextStage, type BranchChoice } from './cycle-branch.js';
import type {
  DocumentRepository,
  DocumentRow,
  DocumentTypeRow,
} from '../infrastructure/repositories/document-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { DelegationRepository } from '../infrastructure/repositories/delegation-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { DocumentStatusRepository } from '../infrastructure/repositories/document-status-repository.js';
import type { DocumentSignatureRepository } from '../infrastructure/repositories/document-signature-repository.js';
import type { UserSignatureRepository } from '../infrastructure/repositories/user-signature-repository.js';
import type { DeadlineRepository } from '../infrastructure/repositories/deadline-repository.js';
import type { IdempotencyRepository } from '../infrastructure/repositories/idempotency-repository.js';
import type { DocumentLinkService } from './document-link-service.js';
import type { BudgetService } from './budget-service.js';
import type { IntegrationService } from './integration-service.js';
import { dueAt, type DeadlineWindow } from '../domain/deadline.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { idempotencyRequestHash, isIdempotencyClaimConflict } from '../domain/idempotency.js';
import type { CreationNoticeService } from './creation-notice-service.js';
import type { ReferenceService } from './reference-service.js';
import type { AutomationEvents, AutomationEventInput, PaperSnapshot } from './automation-events.js';

export interface DraftInput {
  typeCode: string;
  siteId: string;
  summary: string;
  amount?: string | null | undefined;
  currency?: string | null | undefined;
  payload: Record<string, unknown>;
  onBehalfOfId?: string | undefined;
  /** Set when an automation raises the paper: one paper per step, whatever happens to the process. */
  automationStepId?: string | undefined;
}

/** The client's Idempotency-Key for one intended document action, with the operation it was sent to. */
export interface IdempotentRequest {
  readonly key: string;
  readonly method: string;
  readonly path: string;
}

export interface Page {
  limit: number;
  offset: number;
  /** Matches are counted only up to this many rows. */
  totalCap: number;
}

type Tx = pg.PoolClient;

export function toState(doc: DocumentRow): state.DocumentState {
  return { status: doc.status, currentStep: doc.currentStep, creatorId: doc.creatorId, revision: doc.revision };
}

export interface DocumentCoreDeps {
  readonly pool: pg.Pool;
  readonly docs: DocumentRepository;
  readonly users: UserRepository;
  readonly audit: AuditRepository;
  readonly notifications: NotificationRepository;
  readonly delegations: DelegationRepository;
  readonly statuses: DocumentStatusRepository;
  readonly signatures: DocumentSignatureRepository;
  readonly userSignatures: UserSignatureRepository;
  readonly deadlines: DeadlineRepository;
  /** Stored HTTP idempotency claims, so a retried create replays instead of duplicating. */
  readonly idempotency: IdempotencyRepository;
  readonly links: DocumentLinkService;
  readonly notices: CreationNoticeService;
  /** What each department may spend: the limit a paper is judged against at submit and at approval. */
  readonly budgets: BudgetService;
  readonly limits: { signatureMaxBytes: number };
  readonly deadlineWindow: DeadlineWindow;
  /** Outbound integrations: a stage that completes is an event other systems can hear about. */
  readonly integrations?: IntegrationService | undefined;
  /** The values an external system wrote onto papers, and the timeline entries it left. */
  readonly references?: ReferenceService | undefined;
  /** The automation engine: a change to a paper is an event an automation can hear about. */
  readonly automation?: AutomationEvents | undefined;
}

/**
 * Shared repositories and internals for the document services. Every document
 * service extends this; it owns no endpoints of its own.
 */
export abstract class DocumentCore {
  protected readonly pool: pg.Pool;
  protected readonly docs: DocumentRepository;
  protected readonly users: UserRepository;
  protected readonly audit: AuditRepository;
  protected readonly notifications: NotificationRepository;
  protected readonly delegations: DelegationRepository;
  protected readonly statuses: DocumentStatusRepository;
  protected readonly signatures: DocumentSignatureRepository;
  protected readonly userSignatures: UserSignatureRepository;
  protected readonly deadlines: DeadlineRepository;
  protected readonly idempotency: IdempotencyRepository;
  protected readonly links: DocumentLinkService;
  protected readonly notices: CreationNoticeService;
  protected readonly budgets: BudgetService;
  protected readonly limits: { signatureMaxBytes: number };
  protected readonly deadlineWindow: DeadlineWindow;
  protected readonly integrations: IntegrationService | null;
  protected readonly referenceValues: ReferenceService | null;
  protected readonly automation: AutomationEvents | null;

  constructor(deps: DocumentCoreDeps) {
    this.pool = deps.pool;
    this.docs = deps.docs;
    this.users = deps.users;
    this.audit = deps.audit;
    this.notifications = deps.notifications;
    this.delegations = deps.delegations;
    this.statuses = deps.statuses;
    this.signatures = deps.signatures;
    this.userSignatures = deps.userSignatures;
    this.deadlines = deps.deadlines;
    this.idempotency = deps.idempotency;
    this.links = deps.links;
    this.notices = deps.notices;
    this.budgets = deps.budgets;
    this.limits = deps.limits;
    this.deadlineWindow = deps.deadlineWindow;
    this.integrations = deps.integrations ?? null;
    this.referenceValues = deps.references ?? null;
    this.automation = deps.automation ?? null;
  }


  /**
   * Runs one document action under the client's Idempotency-Key, when one was
   * sent. The claim is taken inside the action's own transaction -- the same
   * pattern creation uses -- so a double-submit waits on the claim's primary
   * key, rolls its own work back, and replays the first answer; a retry after
   * a lost response (a timeout on the phone) replays instead of meeting the
   * version conflict the first, successful attempt left behind. The same key
   * with a different request is refused, and a refused action leaves the key
   * free, so a corrected retry is a new attempt. Returns true when the stored
   * answer was replayed and no work ran.
   */
  protected async runIdempotentAction(
    p: Principal,
    documentId: string,
    idem: IdempotentRequest | null | undefined,
    body: unknown,
    work: (tx: Tx) => Promise<void>,
  ): Promise<boolean> {
    if (!idem) {
      await withTransaction(this.pool, work);
      return false;
    }
    const requestHash = idempotencyRequestHash(idem.method, idem.path, body);
    const replay = async (): Promise<boolean> => {
      const stored = await this.idempotency.find(this.pool, p.id, idem.key);
      if (!stored) return false;
      if (stored.requestHash !== requestHash) {
        throw conflict('This Idempotency-Key was already used for a different request. Send a new key for a new action.', {
          idempotencyKey: 'reused_with_different_request',
        });
      }
      return true;
    };
    if (await replay()) return true;
    try {
      await withTransaction(this.pool, async (tx) => {
        await this.idempotency.claim(tx, { userId: p.id, key: idem.key, method: idem.method, path: idem.path, requestHash });
        await work(tx);
        await this.idempotency.complete(tx, { userId: p.id, key: idem.key, responseStatus: 204, responseBody: {}, documentId });
      });
      return false;
    } catch (err) {
      if (isIdempotencyClaimConflict(err) && (await replay())) return true;
      throw err;
    }
  }

  /**
   * Tells the automation engine what just happened, inside the caller's transaction, so an event can
   * never describe a change that rolled back. Nothing listens, or the write fails: the paper change
   * still commits, and the failure is logged with its own reason code.
   */
  protected async emitAutomation(tx: Tx, input: AutomationEventInput): Promise<void> {
    if (!this.automation) return;
    await this.automation.emit(tx, input);
  }

  /** A paper as the engine sees it: what a condition and a template can read. */
  protected automationSnapshot(doc: DocumentRow, typeCode: string | null): PaperSnapshot {
    return {
      id: doc.id,
      number: doc.number,
      typeCode,
      status: doc.status,
      step: doc.currentStep,
      amount: doc.amount,
      currency: doc.currency,
      siteId: doc.siteId,
      departmentId: doc.departmentId,
      creatorId: doc.creatorId,
      summary: doc.summary,
      fields: doc.payload ?? {},
    };
  }

  /**
   * The deadline a returned paper comes back with. It is set for the revision that was returned and
   * counted from now, so two papers returned at different moments carry different dates, and a
   * resubmission starts a new clock instead of inheriting the old one.
   */
  protected async openReturnDeadline(tx: Tx, p: { documentId: string; revision: number }): Promise<Date> {
    const row = await this.deadlines.open(tx, {
      documentId: p.documentId,
      revision: p.revision,
      kind: 'resubmit',
      stepNo: null,
      dueAt: dueAt(new Date(), this.deadlineWindow.resubmitHours),
    });
    return row.dueAt;
  }

  /** The deadline a stage opens with, counted from that stage's own waiting allowance. */
  protected async openStepDeadline(tx: Tx, p: { documentId: string; revision: number; workflowId: string }, stepNo: number): Promise<Date | null> {
    const hours = await this.deadlines.stepAllowanceHours(tx, p.workflowId, stepNo);
    if (!hours) return null;
    const row = await this.deadlines.open(tx, {
      documentId: p.documentId,
      revision: p.revision,
      kind: 'step',
      stepNo,
      dueAt: dueAt(new Date(), hours),
    });
    return row.dueAt;
  }

  /** A stage needs a signature when the stage itself says so, or when the whole type does. */
  /** Born after Navision numbered the parent: the child starts with that serial, not a blank. */
  protected async inheritReferenceValues(tx: Tx, parentId: string, childId: string, type: DocumentTypeRow): Promise<void> {
    if (!this.referenceValues) return;
    await this.referenceValues.inheritFromParent(
      tx, parentId, childId,
      type.formSchema.fields.filter((f) => f.reference === true).map((f) => f.key),
    );
  }

  protected signatureRequired(type: DocumentTypeRow, step: WorkflowStep): boolean {
    return type.requiresSignature || step.requiresSignature;
  }

  /**
   * A type is creatable when a rule allows creating that paper type. The type's creator roles and an
   * explicit grant on the account are both written as rules on the type by flow_refresh_person_rules,
   * so the two ways of being granted a type are one answer, and a rule can refuse either.
   */
  protected creatable(p: Principal, t: DocumentTypeRow): boolean {
    return canOnDocumentType(p, 'documents.create', t.id);
  }

  protected validatePayload(type: DocumentTypeRow, payload: Record<string, unknown>): Record<string, unknown> {
    const result = buildPayloadValidator(type.formSchema).safeParse(payload);
    if (!result.success) {
      const fields: Record<string, string> = {};
      for (const issue of result.error.issues) fields[String(issue.path[0] ?? '_')] = issue.code;
      throw invalid('Payload does not match the document form', fields);
    }
    return result.data as Record<string, unknown>;
  }

  protected async requireType(code: string): Promise<DocumentTypeRow> {
    const type = await this.docs.findTypeByCode(this.pool, code);
    if (!type) throw notFound('Unknown document type');
    return type;
  }

  protected async typeById(db: pg.Pool | Tx, id: string): Promise<DocumentTypeRow> {
    const found = await this.docs.findTypeById(db, id);
    if (!found) throw notFound('Unknown document type');
    return found;
  }

  protected async lockOwned(tx: Tx, id: string, version: number): Promise<DocumentRow> {
    const doc = await this.docs.lock(tx, id);
    if (!doc) throw notFound('Document not found');
    if (doc.version !== version) throw conflict('Document changed, reload and retry');
    return doc;
  }

  protected async lockInReview(tx: Tx, id: string, version: number) {
    const doc = await this.lockOwned(tx, id, version);
    if (doc.status !== 'IN_REVIEW') throw conflict('Document is not in review');
    const wf = await this.docs.loadWorkflow(tx, doc.workflowId);
    const step = state.stepFor(wf, doc.currentStep);
    return { doc, wf, step };
  }

  protected async stepContext(db: pg.Pool | Tx, doc: DocumentRow): Promise<StepContext> {
    return {
      creatorId: doc.creatorId,
      siteId: doc.siteId,
      departmentManagerId: await this.docs.departmentManagerId(db, doc.departmentId),
      priorApproverIds: await this.docs.priorApproverIds(db, doc.id, doc.revision),
      assigneeId: doc.currentStep === null ? null : await this.docs.openStepAssignee(db, doc.id, doc.currentStep, doc.revision),
      // The paper travels with every step decision: a rule about its type or its amount has to be
      // able to decide, and a question without the paper is a question no such rule can answer.
      paper: {
        id: doc.id,
        documentTypeId: doc.docTypeId,
        departmentId: doc.departmentId,
        status: doc.status,
        amount: doc.amount === null || doc.amount === undefined ? null : Number(doc.amount),
        stepNo: doc.currentStep ?? null,
      },
    };
  }

  /** Direct step authority, or a delegator whose active delegation covers this document (spec 4.6). */
  protected async stepAuthority(
    tx: Tx,
    p: Principal,
    doc: DocumentRow,
    step: WorkflowStep,
    options: { ignoreAssignee?: boolean } = {},
  ): Promise<string | null> {
    const base = await this.stepContext(tx, doc);
    const ctx = options.ignoreAssignee ? { ...base, assigneeId: null } : base;
    if (canActOnStep(p, step, ctx)) return null;
    const delegatorIds = await this.delegations.activeDelegatorIds(tx, p.id, doc.docTypeId);
    if (delegatorIds.length === 0) {
      // The refusal names the rule that decided it, so the person is told why rather than that they are not.
      const decision = step.id
        ? stageDecision(p, 'documents.approve', step.id, { ...ctx.paper, siteId: ctx.siteId, creatorId: ctx.creatorId })
        : null;
      throw new AppError('forbidden', 'You cannot act on this step', { step: 'not_yours' }, decision?.decidedBy?.code ?? undefined);
    }
    const delegators: Principal[] = [];
    for (const id of delegatorIds) {
      const dp = await this.users.loadPrincipal(tx, id);
      if (dp) delegators.push(dp);
    }
    const onBehalfOf = canActOnBehalf(p, delegators, step, ctx);
    if (!onBehalfOf) throw new AppError('forbidden', 'You cannot act on this step', { step: 'not_yours' });
    return onBehalfOf;
  }

  /**
   * The same question, optionally ignoring the hand-over. Reassignment asks it that way: a stage that
   * has been handed to one person must still be handable by the others who could hold it, or a paper
   * strands the moment its holder goes on leave.
   */
  protected async requireStepAuthority(
    tx: Tx,
    p: Principal,
    doc: DocumentRow,
    step: WorkflowStep,
    options: { ignoreAssignee?: boolean } = {},
  ): Promise<void> {
    await this.stepAuthority(tx, p, doc, step, options);
  }

  /**
   * The stage a paper goes to when this one decides. A node whose condition chooses a side sends the
   * paper down that side, which may skip stages; with no condition the paper takes the stage after
   * this one. null means the cycle ends here. The answer is read from the cycle, never from a stage
   * number written in the source.
   */
  protected async nextStage(
    tx: Tx,
    doc: DocumentRow,
    wf: WorkflowDefinition,
    stepNo: number,
    branchOverride?: 'true' | 'false',
  ): Promise<{ next: WorkflowStep | null; branch: BranchChoice | null }> {
    const branch = await chooseNextStage(tx, {
      workflowId: doc.workflowId,
      stepNo,
      paper: { amount: doc.amount, payload: doc.payload },
      ...(branchOverride ? { branchOverride } : {}),
    });
    if (branch.fromCanvas) {
      // The canvas decided: its true/false side, its single connection, or the end of the cycle.
      // Never the next number, which would walk the paper through the side it did not take.
      return { next: branch.nextStep === null ? null : (wf.steps.find((s) => s.stepNo === branch.nextStep) ?? null), branch };
    }
    const current = wf.steps.find((s) => s.stepNo === stepNo);
    return { next: current ? (wf.steps.find((s) => s.stepNo === current.stepNo + 1) ?? null) : null, branch: null };
  }

  /** Why a stage reaches nobody, in words the person holding the paper can act on. */
  private emptyStageMessage(step: WorkflowStep): string {
    const reason =
      step.resolver === 'creator_department_manager'
        ? 'the department manager of the creator\u2019s department is not set'
        : step.resolver === 'creator_factory_manager'
          ? 'no factory manager is assigned to this factory'
          : `no active account at this factory holds the ${step.roleCode} position`;
    return `Stage ${step.stepNo} would reach nobody: ${reason}.`;
  }

  /**
   * Refuses a paper that would enter a stage nobody can hold. The reason travels as a code the
   * screens translate, and the message names the stage so the server log says the same thing.
   */
  protected async assertStageHasHolder(
    tx: Tx,
    doc: DocumentRow,
    wf: WorkflowDefinition,
    status: string,
    stepNo: number | null,
  ): Promise<void> {
    if (status !== 'IN_REVIEW' || stepNo === null) return;
    const step = wf.steps.find((s) => s.stepNo === stepNo);
    if (!step) return;
    // A subflow stage is held by nobody on purpose: the linked paper decides it, so asking who
    // holds it would refuse every paper that reaches one.
    if (step.actionKind === 'subflow') return;
    const ctx = await this.stepContext(tx, { ...doc, status: 'IN_REVIEW', currentStep: stepNo });
    const resolved = await resolveStageHolders(tx, { users: this.users, delegations: this.delegations }, doc, step, ctx);
    if (resolved.holders.length > 0) return;
    // A stage whose only holder is the person raising the paper is a dead end the product must refuse
    // rather than accept: the creator may never approve their own paper, so the paper would sit in
    // front of them forever and nothing on the screen would say why.
    if (resolved.onlyCreatorHolds) {
      throw invalid(
        `Stage ${step.stepNo} is held only by you, and nobody can approve a paper they raised themselves. ` +
          'Delegate that stage to a colleague before you send it, or ask a GM or CFO to give it a second holder.',
        { step: 'creator_is_only_holder', stage: String(step.stepNo) },
      );
    }
    const ruleNames = [...new Set(resolved.blockingRules.map((r) => r.name))].sort();
    if (ruleNames.length > 0) {
      const rule = ruleNames.join('; ');
      // The figure is quoted only when a rule that blocked the stage is about the amount. Naming it
      // against an unrelated rule would send the reader to look at a number that never mattered.
      const amount = resolved.blockingRules.some((r) => r.amountCondition) && doc.amount !== null
        ? Number(doc.amount).toFixed(2)
        : undefined;
      const what = amount === undefined ? 'this paper' : amount;
      const only = resolved.candidateCount === 1;
      const who = only ? 'the only holder is not allowed to approve' : 'none of the possible holders can approve';
      const advice = only ? 'review the rule or give the stage to another eligible person' : 'review the rules or give the stage to another eligible person';
      throw invalid(
        `Stage ${step.stepNo} would reach nobody: ${who} ${what} under the current rules. Blocking rules: '${rule}'. A GM or CFO can ${advice}.`,
        {
          step: 'no_holder',
          stage: String(step.stepNo),
          rule,
          reason: only ? (amount === undefined ? 'holder_rule' : 'holder_rule_amount') : (amount === undefined ? 'holders_rule' : 'holders_rule_amount'),
          ...(amount === undefined ? {} : { amount: String(doc.amount) }),
        },
      );
    }
    if (resolved.candidateCount > 0) {
      throw invalid(`Stage ${step.stepNo} would reach nobody: no assigned or configured holder is eligible to approve this paper. A GM or CFO can review the stage's holder settings.`, {
        step: 'no_holder', stage: String(step.stepNo), reason: 'holders_ineligible',
      });
    }
    throw invalid(`${this.emptyStageMessage(step)} A GM or CFO can fix it, then the paper moves.`, {
      step: 'no_holder',
      stage: String(step.stepNo),
      ...(step.resolver === 'creator_department_manager' ? { reason: 'manager_unset' } : {}),
    });
  }

  /**
   * The whole route this paper will take, from the stage it enters to the end of its cycle, following
   * the side its own condition chooses at every branch. A paper is accepted into that route only when
   * every stage on it has someone to hold it: a stage that reaches nobody can never be decided, so
   * finding it at the moment of a decision would throw that decision away and leave the paper where
   * nobody can move it.
   */
  protected async assertRouteCanBeHeld(tx: Tx, doc: DocumentRow, wf: WorkflowDefinition, fromStepNo: number): Promise<void> {
    // A worklist, not a line: a subflow stage continues down either of its sides depending on
    // the linked paper, so both sides are checked before this paper is accepted into the route.
    const seen = new Set<number>();
    const queue: number[] = [fromStepNo];
    while (queue.length > 0) {
      const stepNo = queue.shift()!;
      if (seen.has(stepNo)) continue;
      seen.add(stepNo);
      await this.assertStageHasHolder(tx, doc, wf, 'IN_REVIEW', stepNo);
      const step = wf.steps.find((s) => s.stepNo === stepNo);
      if (!step) continue;
      if (step.actionKind === 'subflow') {
        for (const side of ['true', 'false'] as const) {
          const next = (await this.nextStage(tx, doc, wf, step.stepNo, side)).next;
          if (next) queue.push(next.stepNo);
        }
      } else {
        const next = (await this.nextStage(tx, doc, wf, step.stepNo)).next;
        if (next) queue.push(next.stepNo);
      }
    }
  }

  /**
   * The people who can actually hold this stage of this paper: the department manager of the
   * creator's department, or whoever holds the stage role at the paper's factory, never the
   * creator and never someone who already decided this revision. An empty list means the paper
   * would sit in front of nobody, so callers refuse rather than file it.
   */
  protected async stepHolderIds(db: pg.Pool | Tx, doc: DocumentRow, step: WorkflowStep, ignoreAssignee = false): Promise<string[]> {
    const ctx = await this.stepContext(db, { ...doc, status: 'IN_REVIEW', currentStep: step.stepNo });
    // The same resolution the decision itself applies: role holders, the resolved department manager,
    // the people a rule granted the stage by name, and their active delegates - minus the creator and
    // anyone who already decided this revision. The route check and the act cannot disagree, because
    // they now ask one function.
    return resolveStageHolderIds(db, { users: this.users, delegations: this.delegations }, doc, step, ignoreAssignee ? { ...ctx, assigneeId: null } : ctx);
  }

  /** People who can act on the document's current step now, for reminders and escalation. */
  async currentStepHolderIds(db: pg.Pool | Tx, documentId: string, options: { ignoreAssignee?: boolean } = {}): Promise<{ doc: DocumentRow; typeCode: string; holderIds: string[] } | null> {
    const doc = await this.docs.detail(db, documentId);
    if (!doc || doc.status !== 'IN_REVIEW' || doc.currentStep === null) return null;
    const wf = await this.docs.loadWorkflow(db, doc.workflowId);
    const step = wf.steps.find((s) => s.stepNo === doc.currentStep);
    if (!step) return null;
    const holders = await this.stepHolderIds(db, doc, step, options.ignoreAssignee);
    return { doc, typeCode: doc.typeCode, holderIds: holders };
  }

  protected async notifyStepHolders(
    tx: Tx,
    doc: DocumentRow,
    wf: WorkflowDefinition,
    stepNo: number,
    typeCode: string,
    extra: Record<string, unknown> = {},
  ): Promise<void> {
    const step = wf.steps.find((s) => s.stepNo === stepNo);
    // Nobody holds a subflow stage, so nobody is told to act on it; the writer is told about
    // the linked paper itself when it is raised.
    if (!step || step.actionKind === 'subflow') return;
    const holders = await this.stepHolderIds(tx, doc, step);
    await this.notifications.insertMany(
      tx,
      holders.map((userId) => ({ userId, documentId: doc.id, event: 'awaiting_action', payload: { typeCode, step: stepNo, ...extra } })),
    );
  }

  protected notifyCreator(tx: Tx, doc: DocumentRow, event: string, typeCode: string, extra: Record<string, unknown> = {}): Promise<{ id: string; userId: string }[]> {
    return this.notifications.insertMany(tx, [{ userId: doc.creatorId, documentId: doc.id, event, payload: { typeCode, ...extra } }]);
  }

  protected async notifyRole(
    tx: Tx,
    doc: DocumentRow,
    role: string,
    event: string,
    typeCode: string,
    extra: Record<string, unknown> = {},
  ): Promise<void> {
    const ids = await this.users.listByRoleAtSite(tx, role, doc.siteId);
    await this.notifications.insertMany(tx, ids.map((userId) => ({ userId, documentId: doc.id, event, payload: { typeCode, ...extra } })));
  }
}
