import { __DocumentLifecycleService_approve as __delegate_DocumentLifecycleService_approve } from './approval.js';
import { __DocumentLifecycleService_createDraftOnce as __delegate_DocumentLifecycleService_createDraftOnce } from './draft-creation.js';
import { __DocumentLifecycleService_submit as __delegate_DocumentLifecycleService_submit, __DocumentLifecycleService_updateDraft as __delegate_DocumentLifecycleService_updateDraft } from './submission-and-draft-update.js';
import { __DocumentLifecycleService_returnDocument as __delegate_DocumentLifecycleService_returnDocument, __DocumentLifecycleService_spawnFromNode as __delegate_DocumentLifecycleService_spawnFromNode } from './return-and-spawn.js';
import { AppError, conflict, forbiddenBecause } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { type Principal } from '../../domain/authorization.js';
import * as state from '../../domain/document-state.js';
import { can } from '../../domain/capabilities.js';
import { type FieldScope } from '../../domain/rules/fields.js';
import type { DocumentRow } from '../../infrastructure/repositories/document-repository.js';
import { type SignaturePayload } from '../../domain/signature.js';
import type { AutomationVia } from '../../domain/automation-policy.js';
import { toState, type DraftInput, type IdempotentRequest } from '../document-core.js';
import { DocumentSubflowCore } from '../subflow-service.js';
import type { StoredIdempotentResponse } from '../../infrastructure/repositories/idempotency-repository.js';
import type { IdempotentCreate, CreateDraftResult, BulkApprovalResult, Tx } from './return-and-spawn.js';

export class DocumentLifecycleService extends DocumentSubflowCore {
  /**
   * The paper as a field rule reads it. A field rule may carry a condition on the amount, the status,
   * the stage or the writer, so the paper's own values travel with the question about its fields.
   */
 fieldScope(doc: {
    id: string;
    siteId: string;
    departmentId: string | null;
    docTypeId: string;
    status: string;
    creatorId: string;
    amount: string | null;
    currentStep: number | null;
  }): FieldScope {
    return {
      siteId: doc.siteId,
      departmentId: doc.departmentId,
      documentTypeId: doc.docTypeId,
      paperId: doc.id,
      paper: {
        id: doc.id,
        siteId: doc.siteId,
        departmentId: doc.departmentId,
        documentTypeId: doc.docTypeId,
        status: doc.status,
        creatorId: doc.creatorId,
        amount: doc.amount === null ? null : Number(doc.amount),
        stepNo: doc.currentStep ?? null,
      },
    };
  }
async createDraft(p: Principal, input: DraftInput): Promise<DocumentRow> {
    return (await this.createDraftOnce(p, input, null)).document;
  }
async createDraftIdempotent(p: Principal, input: DraftInput, idem: IdempotentCreate): Promise<CreateDraftResult> {
    return this.createDraftOnce(p, input, idem);
  }
 replayStored(stored: StoredIdempotentResponse, requestHash: string): CreateDraftResult {
    if (stored.requestHash !== requestHash) {
      throw conflict('This Idempotency-Key was already used for a different request. Send a new key for a new paper.', {
        idempotencyKey: 'reused_with_different_request',
      });
    }
    return { document: stored.responseBody as DocumentRow, replayed: true };
  }
async receive(p: Principal, id: string, version: number, idem?: IdempotentRequest | null): Promise<boolean> {
    return this.runIdempotentAction(p, id, idem, { version }, async (tx) => {
      const { doc, step } = await this.lockInReview(tx, id, version);
      this.guardSubflowStep(step);
      await this.requireStepAuthority(tx, p, doc, step);
      if (step.actionKind !== 'receive_and_approve') throw conflict('This step does not need to be marked as received');
      if (!(await this.docs.markReceived(tx, id, step.stepNo, doc.revision, p.id))) throw conflict('Step already received');
      await this.docs.logHandover(tx, { documentId: id, stepNo: step.stepNo, kind: 'receive', actorId: p.id });
      await this.docs.touch(tx, id);
    });
  }
async withdraw(p: Principal, id: string, version: number, idem?: IdempotentRequest | null): Promise<boolean> {
    return this.runIdempotentAction(p, id, idem, { version }, async (tx) => {
      const doc = await this.lockOwned(tx, id, version);
      const t = state.withdraw(toState(doc), p.id);
      await this.docs.applyTransition(tx, id, t);
      await this.deadlines.closeAllOpen(tx, id, 'superseded');
      await this.docs.logHandover(tx, { documentId: id, stepNo: null, kind: 'withdraw', actorId: p.id });
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'withdraw', before: { status: doc.status }, after: { status: t.status } });
      const type = await this.typeById(tx, doc.docTypeId);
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
async deleteDraft(p: Principal, id: string, version: number): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const doc = await this.lockOwned(tx, id, version);
      if (doc.creatorId !== p.id || doc.status !== state.DocumentStatus.Draft) throw forbiddenBecause('not_your_draft', 'Only your own draft can be deleted');
      if (!can(p, 'documents.deleteDraft', doc.siteId)) throw forbiddenBecause('cannot_delete_draft', 'Deleting drafts is not allowed for your account');
      // A paper raised by another paper already carries its own number; deleting it would leave a gap
      // in the series, so it is withdrawn instead.
      if (await this.links.hasParent(tx, id)) throw conflict('This paper was raised by another paper and already carries its number. Withdraw it instead of deleting it.', { document: 'has_parent' });
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'delete_draft', before: { summary: doc.summary }, after: null });
      await tx.query('DELETE FROM documents WHERE id = $1', [id]);
    });
  }
async bulkApprove(p: Principal, items: { id: string; version: number }[]): Promise<BulkApprovalResult[]> {
    if (!can(p, 'approvals.bulkApprove')) throw forbiddenBecause('cannot_bulk_approve', 'Bulk approval is not allowed for your account');
    const out: BulkApprovalResult[] = [];
    for (const it of items) {
      try {
        await this.approve(p, it.id, it.version);
        out.push({ id: it.id, ok: true });
      } catch (e) {
        // A refusal keeps the reason it named, so the screen can say what to do and the log says why.
        const fields = e instanceof AppError ? e.fields : undefined;
        out.push({
          id: it.id,
          ok: false,
          code: e instanceof AppError ? e.code : 'internal',
          reason: fields ? Object.values(fields)[0] : undefined,
          message: e instanceof Error ? e.message : 'failed',
        });
      }
    }
    return out;
  }

  approve(p: Principal, id: string, version: number, signature?: SignaturePayload | null, via?: AutomationVia, idem?: IdempotentRequest | null): Promise<boolean> { return __delegate_DocumentLifecycleService_approve.call(this, p, id, version, signature, via, idem); }
  createDraftOnce(p: Principal, input: DraftInput, idem: IdempotentCreate | null): Promise<CreateDraftResult> { return __delegate_DocumentLifecycleService_createDraftOnce.call(this, p, input, idem); }
  submit(p: Principal, id: string, version: number, idem?: IdempotentRequest | null): Promise<boolean> { return __delegate_DocumentLifecycleService_submit.call(this, p, id, version, idem); }
  updateDraft(p: Principal, id: string, version: number, input: Pick<DraftInput, 'summary' | 'amount' | 'currency' | 'payload'>): Promise<void> { return __delegate_DocumentLifecycleService_updateDraft.call(this, p, id, version, input); }
  returnDocument(p: Principal, id: string, version: number, comment: string, to?: 'creator' | 'accounts_admin', via?: AutomationVia, idem?: IdempotentRequest | null): Promise<boolean> { return __delegate_DocumentLifecycleService_returnDocument.call(this, p, id, version, comment, to, via, idem); }
  spawnFromNode(tx: Tx, input: { doc: DocumentRow; stepNo: number; approverId: string }): Promise<void> { return __delegate_DocumentLifecycleService_spawnFromNode.call(this, tx, input); }
}

