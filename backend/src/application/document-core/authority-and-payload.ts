import type pg from 'pg';
import { conflict, invalid, notFound } from '../../shared/errors.js';
import { type Principal } from '../../domain/authorization.js';
import { resolveStageHolderIds } from '../stage-holders.js';
import * as state from '../../domain/document-state.js';
import { buildPayloadValidator } from '../../domain/form-schema.js';
import type { WorkflowStep } from '../../domain/workflow.js';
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
import type { AutomationEvents } from '../automation-events.js';
import { DocumentCore } from './document-core.js';

export const __DocumentCore_validatePayload: DocumentCore['validatePayload'] = function(this: DocumentCore, type: DocumentTypeRow, payload: {[key: string]: unknown}) {
    const result = buildPayloadValidator(type.formSchema).safeParse(payload);
    if (!result.success) {
      const fields: {[key: string]: string} = {};
      for (const issue of result.error.issues) fields[String(issue.path[0] ?? '_')] = issue.code;
      throw invalid('Payload does not match the document form', fields);
    }
    return result.data as {[key: string]: unknown};
  };

export const __DocumentCore_requireStepAuthority: DocumentCore['requireStepAuthority'] = async function(this: DocumentCore, tx: Tx, p: Principal, doc: DocumentRow, step: WorkflowStep, options: { ignoreAssignee?: boolean } = {}) {
    await this.stepAuthority(tx, p, doc, step, options);
  };

export const __DocumentCore_emptyStageMessage: DocumentCore['emptyStageMessage'] = function(this: DocumentCore, step: WorkflowStep) {
    const reason =
      step.resolver === 'creator_department_manager'
        ? 'the department manager of the creator\u2019s department is not set'
        : step.resolver === 'creator_factory_manager'
          ? 'no factory manager is assigned to this factory'
          : `no active account at this factory holds the ${step.roleCode} position`;
    return `Stage ${step.stepNo} would reach nobody: ${reason}.`;
  };

export const __DocumentCore_currentStepHolderIds: DocumentCore['currentStepHolderIds'] = async function(this: DocumentCore, db: pg.Pool | Tx, documentId: string, options: { ignoreAssignee?: boolean } = {}) {
    const doc = await this.docs.detail(db, documentId);
    if (!doc || doc.status !== state.DocumentStatus.InReview || doc.currentStep === null) return null;
    const wf = await this.docs.loadWorkflow(db, doc.workflowId);
    const step = wf.steps.find((s) => s.stepNo === doc.currentStep);
    if (!step) return null;
    const holders = await this.stepHolderIds(db, doc, step, options.ignoreAssignee);
    return { doc, typeCode: doc.typeCode, holderIds: holders };
  };

export const __DocumentCore_stepHolderIds: DocumentCore['stepHolderIds'] = async function(this: DocumentCore, db: pg.Pool | Tx, doc: DocumentRow, step: WorkflowStep, ignoreAssignee = false) {
    const ctx = await this.stepContext(db, { ...doc, status: state.DocumentStatus.InReview, currentStep: step.stepNo });
    // The same resolution the decision itself applies: role holders, the resolved department manager,
    // the people a rule granted the stage by name, and their active delegates - minus the creator and
    // anyone who already decided this revision. The route check and the act cannot disagree, because
    // they now ask one function.
    return resolveStageHolderIds(db, { users: this.users, delegations: this.delegations }, doc, step, ignoreAssignee ? { ...ctx, assigneeId: null } : ctx);
  };

export const __DocumentCore_inheritReferenceValues: DocumentCore['inheritReferenceValues'] = async function(this: DocumentCore, tx: Tx, parentId: string, childId: string, type: DocumentTypeRow) {
    if (!this.referenceValues) return;
    await this.referenceValues.inheritFromParent(
      tx, parentId, childId,
      type.formSchema.fields.filter((f) => f.reference === true).map((f) => f.key),
    );
  };

export const __DocumentCore_lockInReview: DocumentCore['lockInReview'] = async function(this: DocumentCore, tx: Tx, id: string, version: number) {
    const doc = await this.lockOwned(tx, id, version);
    if (doc.status !== state.DocumentStatus.InReview) throw conflict('Document is not in review');
    const wf = await this.docs.loadWorkflow(tx, doc.workflowId);
    const step = state.stepFor(wf, doc.currentStep);
    return { doc, wf, step };
  };

export const __DocumentCore_lockOwned: DocumentCore['lockOwned'] = async function(this: DocumentCore, tx: Tx, id: string, version: number) {
    const doc = await this.docs.lock(tx, id);
    if (!doc) throw notFound('Document not found');
    if (doc.version !== version) throw conflict('Document changed, reload and retry');
    return doc;
  };

export const __DocumentCore_requireType: DocumentCore['requireType'] = async function(this: DocumentCore, code: string) {
    const type = await this.docs.findTypeByCode(this.pool, code);
    if (!type) throw notFound('Unknown document type');
    return type;
  };

export interface DraftInput {
  typeCode: string;
  siteId: string;
  summary: string;
  amount?: string | null | undefined;
  currency?: string | null | undefined;
  payload: {[key: string]: unknown};
  onBehalfOfId?: string | undefined;
  /** Set when an automation raises the paper: one paper per step, whatever happens to the process. */
  automationStepId?: string | undefined;
  /** Set only by the demo-data action (#51); the HTTP create body is strict and cannot carry it. */
  isDemo?: boolean | undefined;
  /** His 17.7: custody on a person rather than a charge on the department budget. */
  custody?: boolean | undefined;
}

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

export type Tx = pg.PoolClient;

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
