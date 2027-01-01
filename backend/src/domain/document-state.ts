import { conflict, forbiddenBecause, invalid } from '../shared/errors.js';
import type { WorkflowDefinition, WorkflowStep } from './workflow.js';

/** The states a paper moves through, as values: transitions name the state
 * through these, never a bare string, so a mistyped state cannot compile. */
export const DocumentStatus = {
  Draft: 'DRAFT',
  InReview: 'IN_REVIEW',
  AtPurchasing: 'AT_PURCHASING',
  ReturnedToAdmin: 'RETURNED_TO_ADMIN',
  Returned: 'RETURNED',
  Approved: 'APPROVED',
  Paid: 'PAID',
  Cancelled: 'CANCELLED',
} as const;
export type DocumentStatus = (typeof DocumentStatus)[keyof typeof DocumentStatus];

export interface DocumentState {
  readonly status: DocumentStatus;
  readonly currentStep: number | null;
  readonly creatorId: string;
  readonly revision: number;
}

export interface Transition {
  readonly status: DocumentStatus;
  readonly currentStep: number | null;
  readonly revision: number;
  readonly handoverKind: 'submit' | 'self_approve' | 'approve' | 'return' | 'relay' | 'withdraw' | 'purchase' | 'cancel' | 'pay';
  readonly fromStep: number | null;
}

export const COMMENT_MIN = 10;
export const COMMENT_MAX = 2000;

export function stepFor(workflow: WorkflowDefinition, stepNo: number | null): WorkflowStep {
  const found = workflow.steps.find((s) => s.stepNo === stepNo);
  if (!found) throw conflict('Document is not at a workflow step');
  return found;
}

const EDITABLE: readonly DocumentStatus[] = [DocumentStatus.Draft, DocumentStatus.Returned];

export function canEdit(state: DocumentState, userId: string): boolean {
  return state.creatorId === userId && EDITABLE.includes(state.status);
}

export interface SubmitOptions {
  /**
   * True when the writer holds a role whose own papers pass the chain (the administrator, the CEO,
   * the GM, the CFO). The paper still enters the cycle, takes its number and is written by its
   * author; it simply arrives approved, and the handover says so instead of naming a stage nobody
   * decided.
   */
  readonly skipApproval?: boolean;
}

export function submit(state: DocumentState, workflow: WorkflowDefinition, userId: string, options: SubmitOptions = {}): Transition {
  if (state.creatorId !== userId) throw forbiddenBecause('not_the_creator', 'Only the creator can submit');
  if (!EDITABLE.includes(state.status)) throw conflict('Document cannot be submitted in its current state');
  const revision = state.status === DocumentStatus.Returned ? state.revision + 1 : state.revision;
  if (options.skipApproval === true) {
    // No stage is opened, so a cycle with no stages is not a refusal here: the paper's route is the
    // one step from the writer to the terminal state.
    return { status: workflow.terminalState, currentStep: null, revision, handoverKind: 'self_approve', fromStep: null };
  }
  const first = workflow.steps[0];
  if (!first) throw conflict('Workflow has no steps');
  return {
    status: DocumentStatus.InReview,
    currentStep: first.stepNo,
    revision,
    handoverKind: 'submit',
    fromStep: null,
  };
}

export function approve(state: DocumentState, workflow: WorkflowDefinition, nextStepOverride?: number | null): Transition {
  if (state.status !== DocumentStatus.InReview) throw conflict('Document is not in review');
  const current = stepFor(workflow, state.currentStep);
  // A node with a branch sends the paper to the stage the condition chose, which may skip stages.
  const next = nextStepOverride === undefined ? workflow.steps.find((s) => s.stepNo === current.stepNo + 1) : workflow.steps.find((s) => s.stepNo === nextStepOverride);
  if (next) {
    return { status: DocumentStatus.InReview, currentStep: next.stepNo, revision: state.revision, handoverKind: 'approve', fromStep: current.stepNo };
  }
  return {
    status: workflow.terminalState,
    currentStep: null,
    revision: state.revision,
    handoverKind: 'approve',
    fromStep: current.stepNo,
  };
}

export function validateReturnComment(comment: string): string {
  const trimmed = comment.trim();
  if (trimmed.length < COMMENT_MIN || trimmed.length > COMMENT_MAX) {
    throw invalid('Return comment length is out of range', { comment: 'length' });
  }
  return trimmed;
}

/**
 * A return goes where the stage says it goes: back to the writer, or to the accounts admin who
 * relays it to the writer. The destination belongs to the cycle definition, not to a stage number.
 */
export function returnDocument(state: DocumentState, workflow: WorkflowDefinition, to?: 'creator' | 'accounts_admin'): Transition {
  if (state.status !== DocumentStatus.InReview) throw conflict('Document is not in review');
  const current = stepFor(workflow, state.currentStep);
  return {
    // The stage says where a return goes by default; an approver can also send it to the accounts
    // admin on purpose, which is the "Send to admin" action.
    status: (to ?? current.returnTo) === 'creator' ? DocumentStatus.Returned : DocumentStatus.ReturnedToAdmin,
    currentStep: null,
    revision: state.revision,
    handoverKind: 'return',
    fromStep: current.stepNo,
  };
}

export function relay(state: DocumentState): Transition {
  if (state.status !== DocumentStatus.ReturnedToAdmin) throw conflict('Document is not waiting for relay');
  return { status: DocumentStatus.Returned, currentStep: null, revision: state.revision, handoverKind: 'relay', fromStep: null };
}

/** Purchasing marks a requisition as purchased: AT_PURCHASING -> APPROVED (spec: purchasing closes the loop). */
export function purchase(state: DocumentState): Transition {
  if (state.status !== DocumentStatus.AtPurchasing) throw conflict('Document is not waiting for purchasing');
  return { status: DocumentStatus.Approved, currentStep: null, revision: state.revision, handoverKind: 'purchase', fromStep: null };
}

/** Treasury officer records the disbursement of an approved monetary voucher: APPROVED -> PAID (design 4.1). */
export function pay(state: DocumentState): Transition {
  if (state.status !== DocumentStatus.Approved) throw conflict('Only an approved document can be marked paid');
  return { status: DocumentStatus.Paid, currentStep: null, revision: state.revision, handoverKind: 'pay', fromStep: null };
}

export function withdraw(state: DocumentState, userId: string): Transition {
  if (state.creatorId !== userId) throw forbiddenBecause('not_the_creator', 'Only the creator can withdraw');
  if (!EDITABLE.includes(state.status)) throw conflict('Document cannot be withdrawn in its current state');
  return { status: DocumentStatus.Cancelled, currentStep: null, revision: state.revision, handoverKind: 'withdraw', fromStep: null };
}

/** CFO/GM cancels a document that is still in review, with a mandatory reason (spec: admin cancel). */
export function cancel(state: DocumentState): Transition {
  if (state.status !== DocumentStatus.InReview) throw conflict('Only a document in review can be cancelled');
  return { status: DocumentStatus.Cancelled, currentStep: null, revision: state.revision, handoverKind: 'cancel', fromStep: state.currentStep };
}
