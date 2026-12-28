import { __DocumentCore_runIdempotentAction as __delegate_DocumentCore_runIdempotentAction, __DocumentCore_stepAuthority as __delegate_DocumentCore_stepAuthority, __DocumentCore_assertRouteCanBeHeld as __delegate_DocumentCore_assertRouteCanBeHeld, __DocumentCore_nextStage as __delegate_DocumentCore_nextStage, __DocumentCore_stepContext as __delegate_DocumentCore_stepContext, __DocumentCore_notifyStepHolders as __delegate_DocumentCore_notifyStepHolders, __DocumentCore_automationSnapshot as __delegate_DocumentCore_automationSnapshot, __DocumentCore_openStepDeadline as __delegate_DocumentCore_openStepDeadline, __DocumentCore_notifyRole as __delegate_DocumentCore_notifyRole, __DocumentCore_openReturnDeadline as __delegate_DocumentCore_openReturnDeadline } from './stage-routing-and-notices.js';
import { __DocumentCore_validatePayload as __delegate_DocumentCore_validatePayload, __DocumentCore_requireStepAuthority as __delegate_DocumentCore_requireStepAuthority, __DocumentCore_emptyStageMessage as __delegate_DocumentCore_emptyStageMessage, __DocumentCore_currentStepHolderIds as __delegate_DocumentCore_currentStepHolderIds, __DocumentCore_stepHolderIds as __delegate_DocumentCore_stepHolderIds, __DocumentCore_inheritReferenceValues as __delegate_DocumentCore_inheritReferenceValues, __DocumentCore_lockInReview as __delegate_DocumentCore_lockInReview, __DocumentCore_lockOwned as __delegate_DocumentCore_lockOwned, __DocumentCore_requireType as __delegate_DocumentCore_requireType } from './authority-and-payload.js';
import type pg from 'pg';
import { invalid, notFound } from '../../shared/errors.js';
import { type Principal, type StepContext } from '../../domain/authorization.js';
import { canOnDocumentType } from '../../domain/capabilities.js';
import { resolveStageHolders } from '../stage-holders.js';
import type { WorkflowDefinition, WorkflowStep } from '../../domain/workflow.js';
import { DocumentStatus } from '../../domain/document-state.js';
import { type BranchChoice } from '../cycle-branch.js';
import type { DocumentRepository, DocumentRow, DocumentTypeRow } from '../../infrastructure/repositories/document-repository.js';
import type { UserRepository } from '../../infrastructure/repositories/user-repository.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { DelegationRepository } from '../../infrastructure/repositories/delegation-repository.js';
import type { NotificationRepository } from '../../infrastructure/repositories/notification-repository.js';
import type { DocumentStatusRepository } from '../../infrastructure/repositories/document-status-repository.js';
import type { DocumentSignatureRepository } from '../../infrastructure/repositories/document-signature-repository.js';
import type { UserSignatureRepository } from '../../infrastructure/repositories/user-signature-repository.js';
import type { DeadlineRepository } from '../../infrastructure/repositories/deadline-repository.js';
import type { IdempotencyRepository } from '../../infrastructure/repositories/idempotency-repository.js';
import type { DocumentLinkService } from '../document-link-service.js';
import type { BudgetService } from '../budget-service.js';
import type { IntegrationService } from '../integration-service.js';
import { type DeadlineWindow } from '../../domain/deadline.js';
import type { CreationNoticeService } from '../creation-notice-service.js';
import type { ReferenceService } from '../reference-service.js';
import type { AutomationEvents, AutomationEventInput, PaperSnapshot } from '../automation-events.js';
import type { DocumentCoreDeps, Tx, IdempotentRequest } from './authority-and-payload.js';

export abstract class DocumentCore {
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
 readonly idempotency: IdempotencyRepository;
 readonly links: DocumentLinkService;
 readonly notices: CreationNoticeService;
 readonly budgets: BudgetService;
 readonly limits: { signatureMaxBytes: number };
 readonly deadlineWindow: DeadlineWindow;
 readonly integrations: IntegrationService | null;
 readonly referenceValues: ReferenceService | null;
 readonly automation: AutomationEvents | null;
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
 async emitAutomation(tx: Tx, input: AutomationEventInput): Promise<void> {
    if (!this.automation) return;
    await this.automation.emit(tx, input);
  }
 signatureRequired(type: DocumentTypeRow, step: WorkflowStep): boolean {
    return type.requiresSignature || step.requiresSignature;
  }
 creatable(p: Principal, t: DocumentTypeRow): boolean {
    return canOnDocumentType(p, 'documents.create', t.id);
  }
 async typeById(db: pg.Pool | Tx, id: string): Promise<DocumentTypeRow> {
    const found = await this.docs.findTypeById(db, id);
    if (!found) throw notFound('Unknown document type');
    return found;
  }
 notifyCreator(tx: Tx, doc: DocumentRow, event: string, typeCode: string, extra: {[key: string]: unknown} = {}): Promise<{ id: string; userId: string }[]> {
    return this.notifications.insertMany(tx, [{ userId: doc.creatorId, documentId: doc.id, event, payload: { typeCode, ...extra } }]);
  }

  assertStageHasHolder(tx: Tx, doc: DocumentRow, wf: WorkflowDefinition, status: string, stepNo: number | null): Promise<void> { return __DocumentCore_assertStageHasHolder.call(this, tx, doc, wf, status, stepNo); }
  runIdempotentAction(p: Principal, documentId: string, idem: IdempotentRequest | null | undefined, body: unknown, work: (tx: Tx) => Promise<void>): Promise<boolean> { return __delegate_DocumentCore_runIdempotentAction.call(this, p, documentId, idem, body, work); }
  stepAuthority(tx: Tx, p: Principal, doc: DocumentRow, step: WorkflowStep, options?: { ignoreAssignee?: boolean }): Promise<string | null> { return __delegate_DocumentCore_stepAuthority.call(this, tx, p, doc, step, options); }
  assertRouteCanBeHeld(tx: Tx, doc: DocumentRow, wf: WorkflowDefinition, fromStepNo: number): Promise<void> { return __delegate_DocumentCore_assertRouteCanBeHeld.call(this, tx, doc, wf, fromStepNo); }
  nextStage(tx: Tx, doc: DocumentRow, wf: WorkflowDefinition, stepNo: number, branchOverride?: 'true' | 'false'): Promise<{ next: WorkflowStep | null; branch: BranchChoice | null }> { return __delegate_DocumentCore_nextStage.call(this, tx, doc, wf, stepNo, branchOverride); }
  stepContext(db: pg.Pool | Tx, doc: DocumentRow): Promise<StepContext> { return __delegate_DocumentCore_stepContext.call(this, db, doc); }
  notifyStepHolders(tx: Tx, doc: DocumentRow, wf: WorkflowDefinition, stepNo: number, typeCode: string, extra?: {[key: string]: unknown}): Promise<void> { return __delegate_DocumentCore_notifyStepHolders.call(this, tx, doc, wf, stepNo, typeCode, extra); }
  automationSnapshot(doc: DocumentRow, typeCode: string | null): PaperSnapshot { return __delegate_DocumentCore_automationSnapshot.call(this, doc, typeCode); }
  openStepDeadline(tx: Tx, p: { documentId: string; revision: number; workflowId: string }, stepNo: number): Promise<Date | null> { return __delegate_DocumentCore_openStepDeadline.call(this, tx, p, stepNo); }
  notifyRole(tx: Tx, doc: DocumentRow, role: string, event: string, typeCode: string, extra?: {[key: string]: unknown}): Promise<void> { return __delegate_DocumentCore_notifyRole.call(this, tx, doc, role, event, typeCode, extra); }
  openReturnDeadline(tx: Tx, p: { documentId: string; revision: number }): Promise<Date> { return __delegate_DocumentCore_openReturnDeadline.call(this, tx, p); }
  validatePayload(type: DocumentTypeRow, payload: {[key: string]: unknown}): {[key: string]: unknown} { return __delegate_DocumentCore_validatePayload.call(this, type, payload); }
  requireStepAuthority(tx: Tx, p: Principal, doc: DocumentRow, step: WorkflowStep, options?: { ignoreAssignee?: boolean }): Promise<void> { return __delegate_DocumentCore_requireStepAuthority.call(this, tx, p, doc, step, options); }
  emptyStageMessage(step: WorkflowStep): string { return __delegate_DocumentCore_emptyStageMessage.call(this, step); }
  currentStepHolderIds(db: pg.Pool | Tx, documentId: string, options?: { ignoreAssignee?: boolean }): Promise<{ doc: DocumentRow; typeCode: string; holderIds: string[] } | null> { return __delegate_DocumentCore_currentStepHolderIds.call(this, db, documentId, options); }
  stepHolderIds(db: pg.Pool | Tx, doc: DocumentRow, step: WorkflowStep, ignoreAssignee?: boolean): Promise<string[]> { return __delegate_DocumentCore_stepHolderIds.call(this, db, doc, step, ignoreAssignee); }
  inheritReferenceValues(tx: Tx, parentId: string, childId: string, type: DocumentTypeRow): Promise<void> { return __delegate_DocumentCore_inheritReferenceValues.call(this, tx, parentId, childId, type); }
  lockInReview(tx: Tx, id: string, version: number): Promise<{ doc: DocumentRow; wf: WorkflowDefinition; step: WorkflowStep; }> { return __delegate_DocumentCore_lockInReview.call(this, tx, id, version); }
  lockOwned(tx: Tx, id: string, version: number): Promise<DocumentRow> { return __delegate_DocumentCore_lockOwned.call(this, tx, id, version); }
  requireType(code: string): Promise<DocumentTypeRow> { return __delegate_DocumentCore_requireType.call(this, code); }
}


export const __DocumentCore_assertStageHasHolder: DocumentCore['assertStageHasHolder'] = async function(this: DocumentCore, tx: Tx, doc: DocumentRow, wf: WorkflowDefinition, status: string, stepNo: number | null) {
    if (status !== DocumentStatus.InReview || stepNo === null) return;
    const step = wf.steps.find((s) => s.stepNo === stepNo);
    if (!step) return;
    // A subflow stage is held by nobody on purpose: the linked paper decides it, so asking who
    // holds it would refuse every paper that reaches one.
    if (step.actionKind === 'subflow') return;
    const ctx = await this.stepContext(tx, { ...doc, status: DocumentStatus.InReview, currentStep: stepNo });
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
  };
