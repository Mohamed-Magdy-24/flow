import { conflict, forbiddenBecause, invalid, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type pg from 'pg';
import { canRelay, canView, deniedSiteIds, hasSiteAccess, siteScope, type Principal } from '../domain/authorization.js';
import { capabilityRefusal } from '../domain/capabilities.js';
import { canOpenDocument } from './document-visibility.js';
import * as state from '../domain/document-state.js';
import { can } from '../domain/capabilities.js';
import { toState, type IdempotentRequest } from './document-core.js';
import { DocumentSubflowCore } from './subflow-service.js';
import type { DocumentRow } from '../infrastructure/repositories/document-repository.js';
import type { WorkflowStep } from '../domain/workflow.js';

/**
 * Actor actions on a document outside the approval state machine: treasury and
 * purchasing close-out, cancellation, relaying returns, and colleague sharing.
 */
export class DocumentActionsService extends DocumentSubflowCore {
  /** The paper as a rule reads it, so a cancel/purchase grant for one factory or one type decides. */
  private paperFacts(doc: DocumentRow) {
    return {
      id: doc.id, siteId: doc.siteId, departmentId: doc.departmentId, documentTypeId: doc.docTypeId,
      status: doc.status, creatorId: doc.creatorId,
      amount: doc.amount === null || doc.amount === undefined ? null : Number(doc.amount),
      stepNo: doc.currentStep ?? null,
    };
  }

  /** Treasury marks an approved monetary voucher (CDV/PCV) as paid with a reference. */
  async pay(p: Principal, id: string, version: number, reference: string, note: string | undefined, idem?: IdempotentRequest | null): Promise<boolean> {
    const ref = reference.trim();
    if (ref.length < 2 || ref.length > 120) throw invalid('Payment reference length is out of range', { reference: 'length' });
    return this.runIdempotentAction(p, id, idem, { version, reference, note: note ?? null }, async (tx) => {
      const doc = await this.docs.lock(tx, id);
      if (!doc) throw notFound('Document not found');
      if (doc.version !== version) throw conflict('Document changed, reload and retry');
      const t = state.pay(toState(doc));
      const type = await this.typeById(tx, doc.docTypeId);
      if (!['CDV', 'PCV'].includes(type.code)) throw invalid('Only monetary vouchers can be marked paid');
      // Per document type: may the person who approved a stage also record the payment?
      if (!type.allowSelfPayment && (await this.docs.priorApproverIds(tx, id, doc.revision)).includes(p.id)) {
        throw forbiddenBecause('approved_it_yourself', 'You approved a stage of this document, so someone else has to record the payment');
      }
      if (!can(p, 'documents.pay', doc.siteId)) throw forbiddenBecause('cannot_pay', 'Recording payment is not allowed for your account');
      if (!hasSiteAccess(p, doc.siteId)) throw forbiddenBecause('no_location_access', 'No access to this factory');
      if (!(await this.docs.recordPayment(tx, id, ref, note?.trim() ? note.trim() : null, p.id))) throw conflict('Document is already marked paid');
      await this.docs.applyTransition(tx, id, t);
      await this.docs.logHandover(tx, { documentId: id, stepNo: null, kind: 'pay', actorId: p.id, reason: ref });
      await this.notifyCreator(tx, doc, 'paid', type.code);
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'pay', before: { status: doc.status }, after: { status: t.status, reference: ref } });
      await this.emitAutomation(tx, {
        type: 'paper_status',
        documentId: id,
        siteId: doc.siteId,
        actorId: p.id,
        paper: this.automationSnapshot({ ...doc, status: t.status, currentStep: t.currentStep }, type.code),
        trigger: { fromStatus: doc.status, toStatus: t.status, actorId: p.id },
        dedupeKey: `paper_status:${id}:${doc.revision}:${t.status}`,
      });
    });
  }

  /** Purchasing manager closes an approved requisition: AT_PURCHASING -> APPROVED. */
  async purchase(p: Principal, id: string, version: number, note: string | undefined, idem?: IdempotentRequest | null): Promise<boolean> {
    return this.runIdempotentAction(p, id, idem, { version, note: note ?? null }, async (tx) => {
      const doc = await this.docs.lock(tx, id);
      if (!doc) throw notFound('Document not found');
      if (doc.version !== version) throw conflict('Document changed, reload and retry');
      if (!can(p, 'documents.purchase', doc.siteId, this.paperFacts(doc))) throw capabilityRefusal(p, 'documents.purchase', 'Only purchasing can mark purchased', doc.siteId);
      if (!hasSiteAccess(p, doc.siteId)) throw forbiddenBecause('no_location_access', 'No access to this factory');
      const t = state.purchase(toState(doc));
      await this.docs.applyTransition(tx, id, t);
      await this.docs.logHandover(tx, { documentId: id, stepNo: null, kind: 'purchase', actorId: p.id, reason: note?.trim() ? note.trim() : undefined });
      const type = await this.typeById(tx, doc.docTypeId);
      await this.notifyCreator(tx, doc, 'purchased', type.code);
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'purchase', before: { status: doc.status }, after: { status: t.status } });
      await this.emitAutomation(tx, {
        type: 'paper_status',
        documentId: id,
        siteId: doc.siteId,
        actorId: p.id,
        paper: this.automationSnapshot({ ...doc, status: t.status, currentStep: t.currentStep }, type.code),
        trigger: { fromStatus: doc.status, toStatus: t.status, actorId: p.id },
        dedupeKey: `paper_status:${id}:${doc.revision}:${t.status}`,
      });
      await this.resolveSubflowParent(tx, { ...doc, status: t.status, currentStep: null }, p.id);
    });
  }

  /** Whoever holds documents.cancel for this factory and paper cancels it in review, with a mandatory reason; the creator is notified. */
  async cancel(p: Principal, id: string, version: number, reason: string, idem?: IdempotentRequest | null): Promise<boolean> {
    const clean = state.validateReturnComment(reason);
    return this.runIdempotentAction(p, id, idem, { version, reason }, async (tx) => {
      const doc = await this.docs.lock(tx, id);
      if (!doc) throw notFound('Document not found');
      if (doc.version !== version) throw conflict('Document changed, reload and retry');
      if (!can(p, 'documents.cancel', doc.siteId, this.paperFacts(doc))) throw forbiddenBecause('cannot_cancel', 'Cancelling a document in review is not allowed for your account');
      if (!hasSiteAccess(p, doc.siteId)) throw forbiddenBecause('no_location_access', 'No access to this factory');
      const t = state.cancel(toState(doc));
      await this.docs.applyTransition(tx, id, t, { returnedComment: clean });
      await this.deadlines.closeAllOpen(tx, id, 'superseded');
      await this.docs.logHandover(tx, { documentId: id, stepNo: doc.currentStep, kind: 'cancel', actorId: p.id, reason: clean });
      const type = await this.typeById(tx, doc.docTypeId);
      await this.notifyCreator(tx, doc, 'cancelled', type.code);
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'cancel', before: { status: doc.status, step: doc.currentStep }, after: { status: t.status } });
      await this.emitAutomation(tx, {
        type: 'paper_status',
        documentId: id,
        siteId: doc.siteId,
        actorId: p.id,
        paper: this.automationSnapshot({ ...doc, status: t.status, currentStep: t.currentStep }, type.code),
        trigger: { fromStatus: doc.status, toStatus: t.status, actorId: p.id },
        dedupeKey: `paper_status:${id}:${doc.revision}:${t.status}`,
      });
      // Cancelling a linked paper answers the paper waiting on it, down its false side.
      await this.resolveSubflowParent(tx, { ...doc, status: t.status, currentStep: null }, p.id);
    });
  }

  async relay(p: Principal, id: string, version: number, note: string | undefined, idem?: IdempotentRequest | null): Promise<boolean> {
    return this.runIdempotentAction(p, id, idem, { version, note: note ?? null }, async (tx) => {
      const doc = await this.docs.lock(tx, id);
      if (!doc) throw notFound('Document not found');
      if (doc.version !== version) throw conflict('Document changed, reload and retry');
      if (!canRelay(p, doc.siteId)) throw capabilityRefusal(p, 'documents.relay', 'Only Accounts Admin can relay returns', doc.siteId);
      const t = state.relay(toState(doc));
      const merged = note?.trim() ? `${doc.returnedComment ?? ''}\n\n${note.trim()}`.trim() : doc.returnedComment;
      await this.docs.applyTransition(tx, id, t, { returnedComment: merged });
      await this.docs.logHandover(tx, { documentId: id, stepNo: null, kind: 'relay', actorId: p.id, reason: note?.trim() || undefined });
      const type = await this.typeById(tx, doc.docTypeId);
      await this.notifyCreator(tx, doc, 'returned', type.code);
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'relay', before: { status: doc.status }, after: { status: t.status } });
    });
  }

  /** Share a document you can open with one more colleague (read access only). */
  async forward(p: Principal, id: string, toUserId: string): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const doc = await this.docs.detail(tx, id);
      if (!doc) throw notFound('Document not found');
      if (!can(p, 'documents.forward', doc.siteId)) throw forbiddenBecause('cannot_forward', 'Forwarding documents is not allowed for your account');
      if (doc.status === state.DocumentStatus.Draft) throw forbiddenBecause('draft_not_forwardable', 'Drafts cannot be forwarded');
      if (!(await canOpenDocument(tx, this.docs, p, doc))) throw notFound('Document not found');
      const target = await this.users.loadPrincipal(tx, toUserId);
      if (!target || toUserId === p.id) throw invalid('Choose another colleague', { userId: 'unknown' });
      if (deniedSiteIds(target).includes(doc.siteId)) throw forbiddenBecause('colleague_outside_location', 'That colleague is outside this factory');
      if (!hasSiteAccess(target, doc.siteId) && siteScope(p).kind !== 'all') throw forbiddenBecause('colleague_outside_location', 'That colleague is outside this factory');
      await tx.query('INSERT INTO document_shares (document_id, user_id, granted_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [id, toUserId, p.id]);
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'forward', before: null, after: { toUserId } });
      await this.notifications.insertMany(tx, [{ userId: toUserId, documentId: id, event: 'document_forwarded', payload: { typeCode: doc.typeCode } }]);
    });
  }

  /** Could this person hold the stage, setting aside any hand-over? False, never a refusal. */
  private async holdsStage(tx: pg.PoolClient, p: Principal, doc: DocumentRow, step: WorkflowStep): Promise<boolean> {
    try {
      await this.requireStepAuthority(tx, p, doc, step, { ignoreAssignee: true });
      return true;
    } catch {
      return false;
    }
  }

  /** Hands the current step to a named colleague who holds the same step role: they are told, the move is audited. Nobody gains authority they did not already have. */
  async reassign(p: Principal, id: string, version: number, toUserId: string): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const { doc, step } = await this.lockInReview(tx, id, version);
      this.guardSubflowStep(step);
      // The paper has to be theirs to touch at all before either ground below can move it. A share is
      // read-only, and another factory is nothing at all, so neither hands a stage on.
      if (!canView(p, doc)) throw notFound('Document not found');
      // Who may move the paper: someone who could hold this stage, or someone with the reassignment
      // right. The stage is judged without the hand-over, so a peer can take a stage over; the right
      // alone covers the stage whose only holder is away, which would otherwise wait for the role
      // itself to change. It is the target that has to be legitimate, not the mover.
      const holdsStage = await this.holdsStage(tx, p, doc, step);
      const hasRight = can(p, 'approvals.reassign', doc.siteId);
      if (!holdsStage && !hasRight) throw forbiddenBecause('cannot_reassign', 'Reassigning is not allowed for your account');
      const holders = await this.currentStepHolderIds(tx, id, { ignoreAssignee: true });
      if (!holders || toUserId === p.id || !holders.holderIds.includes(toUserId)) throw invalid('That colleague cannot act on this step', { userId: 'ineligible' });
      // The step moves first. Until the record says the paper is theirs, an audit line and a notice
      // would both be claims about something that did not happen - and a notice about a paper that is
      // not theirs sends someone looking for it.
      const from = await this.docs.openStepAssignee(tx, id, step.stepNo, doc.revision);
      const moved = await this.docs.setStepAssignee(tx, id, step.stepNo, doc.revision, toUserId);
      if (!moved) throw conflict('This stage is not open on the paper any more, so it was not reassigned');
      // An auditor reading "reassigned" has to be able to tell a colleague handing their own stage on
      // from an administrator moving a stage nobody could reach.
      const via = holdsStage ? 'stage_holder' : 'reassignment_right';
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'reassign', before: { step: step.stepNo, assigneeId: from }, after: { step: step.stepNo, assigneeId: toUserId, via } });
      await this.notifications.insertMany(tx, [{ userId: toUserId, documentId: id, event: 'document_reassigned', payload: { typeCode: holders.typeCode, step: step.stepNo } }]);
    });
  }
}
