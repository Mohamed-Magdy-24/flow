import type pg from 'pg';
import { AppError, conflict, forbidden, invalid } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { type Principal } from '../domain/authorization.js';
import * as state from '../domain/document-state.js';
import { ROLE } from '../domain/roles.js';
import { can } from '../domain/capabilities.js';
import { holdsPaperRight, PAPER_PERMISSION } from '../domain/paper-permissions.js';
import { assertFieldsEditable, type FieldScope } from '../domain/rules/fields.js';
import type { DocumentRow } from '../infrastructure/repositories/document-repository.js';

type Tx = pg.PoolClient;
import { decodeSignature, validateSignatureImage, type SignaturePayload } from '../domain/signature.js';
import { missingRequiredSlots } from '../domain/paper-form.js';
import type { AutomationVia } from '../domain/automation-policy.js';
import { toState, type DraftInput, type IdempotentRequest } from './document-core.js';
import { DocumentSubflowCore } from './subflow-service.js';
import { idempotencyRequestHash, isIdempotencyClaimConflict } from '../domain/idempotency.js';
import type { StoredIdempotentResponse } from '../infrastructure/repositories/idempotency-repository.js';

/** The client's Idempotency-Key for one intended creation, with the operation it was sent to. */
export interface IdempotentCreate {
  readonly key: string;
  readonly method: string;
  readonly path: string;
}

/** A created draft, and whether it is the stored answer to an earlier identical request. */
export interface CreateDraftResult {
  readonly document: DocumentRow;
  readonly replayed: boolean;
}

/** One item of a bulk approval: what happened to it, and the reason when it was refused. */
export interface BulkApprovalResult {
  id: string;
  ok: boolean;
  code?: string;
  reason?: string;
  message?: string;
}

/**
 * The document lifecycle: drafts, the approval state machine, and withdrawal.
 * Every write here moves a document through domain/document-state transitions.
 */
export class DocumentLifecycleService extends DocumentSubflowCore {
  /**
   * The paper as a field rule reads it. A field rule may carry a condition on the amount, the status,
   * the stage or the writer, so the paper's own values travel with the question about its fields.
   */
  private fieldScope(doc: {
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

  /**
   * Creates a draft under the client's Idempotency-Key. The same key with the
   * same request -- a double-submit, or a retry after the first answer was
   * lost -- replays the stored response and creates nothing; the same key
   * with a different request is refused. Only a successful creation is
   * stored: a refused request leaves the key free, so correcting the form
   * and sending again with the same key is a new attempt, not a conflict.
   */
  async createDraftIdempotent(p: Principal, input: DraftInput, idem: IdempotentCreate): Promise<CreateDraftResult> {
    return this.createDraftOnce(p, input, idem);
  }

  /** The stored answer, replayed when the request matches and refused when the key was reused. */
  private replayStored(stored: StoredIdempotentResponse, requestHash: string): CreateDraftResult {
    if (stored.requestHash !== requestHash) {
      throw conflict('This Idempotency-Key was already used for a different request. Send a new key for a new paper.', {
        idempotencyKey: 'reused_with_different_request',
      });
    }
    return { document: stored.responseBody as DocumentRow, replayed: true };
  }

  private async createDraftOnce(p: Principal, input: DraftInput, idem: IdempotentCreate | null): Promise<CreateDraftResult> {
    // The hash covers the request as sent, before validation normalises the
    // payload: a retry sends the same body, so it hashes the same.
    const requestHash = idem
      ? idempotencyRequestHash(idem.method, idem.path, {
          typeCode: input.typeCode,
          siteId: input.siteId,
          onBehalfOfId: input.onBehalfOfId ?? null,
          summary: input.summary,
          amount: input.amount ?? null,
          currency: input.currency ?? null,
          payload: input.payload,
        })
      : null;
    if (idem && requestHash) {
      const stored = await this.idempotency.find(this.pool, p.id, idem.key);
      if (stored) return this.replayStored(stored, requestHash);
    }
    const type = await this.requireType(input.typeCode);
    if (!this.creatable(p, type)) throw forbidden('Your account cannot create this document type');
    if (!p.siteIds.includes(input.siteId)) throw forbidden('No access to this factory');
    // Per-account switch on top of type and factory grants; default allows exactly what the grants allow.
    if (!can(p, 'documents.create', input.siteId)) throw forbidden('Creating documents is disabled for this account');
    // Who may create a paper in a factory is a paper right, set per person on the access screen.
    if (!holdsPaperRight(p, PAPER_PERMISSION.create, input.siteId)) throw forbidden('Creating papers in this factory is not allowed for your account');
    const payload = this.validatePayload(type, input.payload);
    let owner: Principal = p;
    if (input.onBehalfOfId && input.onBehalfOfId !== p.id) {
      if (!can(p, 'documents.createOnBehalf', input.siteId)) throw forbidden('Creating documents on behalf of someone is not allowed for your account');
      const target = await this.users.loadPrincipal(this.pool, input.onBehalfOfId);
      if (!target || !target.siteIds.includes(input.siteId)) throw invalid('That person does not work at this factory', { onBehalfOfId: 'unknown' });
      if (!this.creatable(target, type)) throw invalid('That person cannot create this document type', { onBehalfOfId: 'type' });
      owner = target;
    }
    // A field this account may not set is refused when the draft is written, so a forbidden value
    // cannot enter the paper and be carried by it afterwards.
    assertFieldsEditable(
      p,
      {
        siteId: input.siteId,
        departmentId: owner.departmentId,
        documentTypeId: type.id,
        paperId: '',
        paper: {
          id: '',
          siteId: input.siteId,
          departmentId: owner.departmentId,
          documentTypeId: type.id,
          status: 'DRAFT',
          creatorId: owner.id,
          amount: input.amount === undefined || input.amount === null ? null : Number(input.amount),
          stepNo: null,
        },
      },
      Object.keys(payload),
    );
    try {
      return await withTransaction(this.pool, async (tx) => {
        // The claim is taken first, inside this transaction: a concurrent
        // double-submit waits here until this creation commits, then its
        // claim fails and everything it wrote rolls back with it.
        if (idem && requestHash) {
          await this.idempotency.claim(tx, { userId: p.id, key: idem.key, method: idem.method, path: idem.path, requestHash });
        }
        const doc = await this.docs.insertDraft(tx, {
          type,
          siteId: input.siteId,
          departmentId: owner.departmentId,
          creatorId: owner.id,
          amount: input.amount ?? null,
          currency: input.currency ?? null,
          summary: input.summary,
          payload,
          automationStepId: input.automationStepId,
        });
        await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: doc.id, action: 'create_draft', before: null, after: { type: type.code, ...(owner.id !== p.id ? { onBehalfOf: owner.id } : {}) } });
        if (owner.id !== p.id) await this.notifications.insertMany(tx, [{ userId: owner.id, documentId: doc.id, event: 'draft_created_for_you', payload: { typeCode: type.code } }]);
        await this.emitAutomation(tx, {
          type: 'paper_created',
          documentId: doc.id,
          siteId: doc.siteId,
          actorId: p.id,
          paper: this.automationSnapshot(doc, type.code),
          trigger: { kind: 'created' },
          dedupeKey: `paper_created:${doc.id}`,
        });
        // The replayable response is stored in the same commit as the paper:
        // there is no moment where the paper exists but a retry cannot find it.
        if (idem) {
          await this.idempotency.complete(tx, { userId: p.id, key: idem.key, responseStatus: 201, responseBody: doc, documentId: doc.id });
        }
        return { document: doc, replayed: false };
      });
    } catch (err) {
      // The losing side of a concurrent double-submit: its transaction has
      // rolled back, and the winner's stored response is the answer.
      if (idem && requestHash && isIdempotencyClaimConflict(err)) {
        const stored = await this.idempotency.find(this.pool, p.id, idem.key);
        if (stored) return this.replayStored(stored, requestHash);
      }
      throw err;
    }
  }

  async updateDraft(
    p: Principal,
    id: string,
    version: number,
    input: Pick<DraftInput, 'summary' | 'amount' | 'currency' | 'payload'>,
  ): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const doc = await this.lockOwned(tx, id, version);
      const afterSubmit = doc.status === 'IN_REVIEW' && doc.creatorId === p.id && can(p, 'documents.editAfterSubmit', doc.siteId);
      if (!state.canEdit(toState(doc), p.id) && !afterSubmit) throw forbidden('Document is not editable');
      const type = await this.typeById(tx, doc.docTypeId);
      const payload = this.validatePayload(type, input.payload);
      // Only what this edit changes is asked about: a rule that forbids a field stops the write that
      // sets it, and names the field, rather than refusing an edit that never touched it.
      const before = (doc.payload ?? {}) as Record<string, unknown>;
      const changed = Object.keys(payload).filter((key) => JSON.stringify(payload[key] ?? null) !== JSON.stringify(before[key] ?? null));
      if ((input.amount ?? null) !== (doc.amount ?? null)) changed.push('amount');
      assertFieldsEditable(p, this.fieldScope(doc), changed);
      // An edit can change the side of a branch the paper takes, so the route it is on is checked
      // again against the values it now carries.
      if (doc.status === 'IN_REVIEW' && doc.currentStep !== null) {
        const wf = await this.docs.loadWorkflow(tx, doc.workflowId);
        await this.assertRouteCanBeHeld(tx, { ...doc, amount: input.amount ?? null, payload }, wf, doc.currentStep);
      }
      await this.docs.updateContent(tx, id, {
        amount: input.amount ?? null,
        currency: input.currency ?? null,
        summary: input.summary,
        payload,
      });
      // Dependent papers follow their parent live: drafts still carrying the old summary take the
      // new one in this same transaction, so parent and child never disagree on screen.
      await this.links.syncDependentDrafts(tx, id, doc.summary, input.summary);
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: afterSubmit ? 'edit_after_submit' : 'update_content', before: { version: doc.version }, after: { version: doc.version + 1 } });
      // A field that changed is an event of its own, one per key, so a workflow can listen for exactly
      // the field it cares about instead of for "the paper was edited".
      for (const [key, value] of Object.entries(payload)) {
        const before = doc.payload[key];
        if (JSON.stringify(before ?? null) === JSON.stringify(value ?? null)) continue;
        await this.emitAutomation(tx, {
          type: 'field_changed',
          documentId: id,
          siteId: doc.siteId,
          actorId: p.id,
          paper: this.automationSnapshot({ ...doc, payload }, type.code),
          trigger: { field: key, value: value === null || value === undefined ? '' : String(value), from: before === null || before === undefined ? '' : String(before) },
          dedupeKey: `field_changed:${id}:${doc.version + 1}:${key}`,
        });
      }
    });
  }

  async submit(p: Principal, id: string, version: number, idem?: IdempotentRequest | null): Promise<boolean> {
    return this.runIdempotentAction(p, id, idem, { version }, async (tx) => {
      const doc = await this.lockOwned(tx, id, version);
      const wf = await this.docs.loadWorkflow(tx, doc.workflowId);
      const type = await this.typeById(tx, doc.docTypeId);
      this.validatePayload(type, doc.payload);
      // A submit carries the draft's values into the approval route. A field this account may not set
      // stops it here and names the field, so a rule written after the draft still holds the paper.
      assertFieldsEditable(p, this.fieldScope(doc), Object.keys(doc.payload ?? {}));
      if (type.formSchema.amountRequired && !doc.amount) throw invalid('Amount is required', { amount: 'required' });
      if (type.minAttachments > 0 || type.attachmentSlots.some((slot) => slot.required)) {
        const files = (await tx.query('SELECT slot_key FROM attachments WHERE document_id = $1', [id])).rows;
        if (files.length < type.minAttachments) throw invalid(`This document type needs at least ${type.minAttachments} attachment(s)`, { attachments: 'required' });
        // A required slot is a named paper the type must carry; any other file does not fill it.
        const missing = missingRequiredSlots(type.attachmentSlots, files.map((f) => f.slot_key as string | null));
        if (missing.length > 0) {
          throw invalid(`This document type needs a file for: ${missing.map((slot) => slot.nameEn).join(', ')}`, {
            attachments: 'slot_required',
            slot: missing[0]!.key,
          });
        }
      }
      // A paper raised from another paper cannot move until that parent is approved, where the link
      // says it must be. The rule is data, set on the node, not a chain in the code.
      await this.links.assertParentsAllowSubmit(tx, id);
      // A budget is a limit, not a report: a paper that would take its department past what is left
      // of its line for the period is refused here, before anything is written, and the refusal says
      // which line, what it had left and what the paper asks for.
      await this.budgets.assertAffordable(tx, doc);
      const t = state.submit(toState(doc), wf, p.id);
      // The whole route the paper will take is checked here, branch by branch, against the values the
      // paper carries now: a stage that reaches nobody can never be decided, so a paper is not
      // accepted into a route it cannot finish. A resubmission is checked again, because an edit can
      // change the side of a branch the paper takes.
      await this.assertRouteCanBeHeld(tx, { ...doc, revision: t.revision }, wf, t.currentStep!);
      const firstSubmit = doc.number === null;
      let number = doc.number;
      if (!number) {
        const siteCode = await this.docs.siteCode(tx, doc.siteId);
        number = await this.docs.issueNumber(tx, type, doc.siteId, siteCode, new Date().getUTCFullYear());
        await this.docs.setNumber(tx, id, number);
      }
      await this.docs.applyTransition(tx, id, t, { submittedAt: true });
      await this.docs.openStepInstance(tx, id, t.currentStep!, t.revision);
      // Sending a returned paper back ends the clock that return started; the new cycle opens its own.
      if (doc.status === 'RETURNED') await this.deadlines.closeReturn(tx, { documentId: id, revision: doc.revision, outcome: 'met' });
      const stepDueAt = await this.openStepDeadline(tx, { documentId: id, revision: t.revision, workflowId: doc.workflowId }, t.currentStep!);
      await this.docs.logHandover(tx, { documentId: id, stepNo: t.currentStep, kind: 'submit', actorId: p.id });
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'submit', before: { status: doc.status }, after: { status: t.status, step: t.currentStep, dueAt: stepDueAt?.toISOString() ?? null } });
      await this.notifyStepHolders(tx, { ...doc, revision: t.revision }, wf, t.currentStep!, type.code, stepDueAt ? { dueAt: stepDueAt.toISOString() } : {});
      await this.enterSubflow(tx, { ...doc, status: t.status, currentStep: t.currentStep, revision: t.revision, number }, wf, p.id);
      // A paper enters the world once, when it first leaves the writer's hands.
      if (firstSubmit) await this.notices.paperCreated(tx, { doc: { ...doc, number }, wf, typeCode: type.code, firstStepNo: t.currentStep! });
      const after = { ...doc, number, status: t.status, currentStep: t.currentStep };
      await this.emitAutomation(tx, {
        type: 'paper_submitted',
        documentId: id,
        siteId: doc.siteId,
        actorId: p.id,
        paper: this.automationSnapshot(after, type.code),
        trigger: { fromStatus: doc.status, toStatus: t.status, step: t.currentStep },
        dedupeKey: `paper_submitted:${id}:${t.revision}`,
      });
      await this.emitAutomation(tx, {
        type: 'paper_status',
        documentId: id,
        siteId: doc.siteId,
        actorId: p.id,
        paper: this.automationSnapshot(after, type.code),
        trigger: { fromStatus: doc.status, toStatus: t.status, step: t.currentStep },
        dedupeKey: `paper_status:${id}:${t.revision}:${t.status}`,
      });
    });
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

  /**
   * Approves the current stage. When the stage or the type asks for a signature, the approver's own
   * signature is applied: the active one of the signatures on their account, or the one drawn in
   * this request. With neither, a stage that needs a signature refuses the approval -- in bulk and
   * through automation too, since both decide through here. The mark is stamped with their name,
   * Flow ID and position at that moment. A delegate signs with their own active signature, never
   * the delegator's, and the paper records whose behalf it was on.
   */
  async approve(p: Principal, id: string, version: number, signature?: SignaturePayload | null, via?: AutomationVia, idem?: IdempotentRequest | null): Promise<boolean> {
    const drawn = decodeSignature(signature, this.limits.signatureMaxBytes);
    // What other systems are told once the approval has committed, so a queued call never describes a
    // decision that rolled back.
    const announcement: { value: { documentId: string; number: string | null; typeCode: string; stepNo: number; status: string; workflowId: string } | null } = { value: null };
    const replayed = await this.runIdempotentAction(p, id, idem, { version, signature: signature ?? null }, async (tx) => {
      const { doc, wf, step } = await this.lockInReview(tx, id, version);
      this.guardSubflowStep(step);
      const onBehalfOf = await this.stepAuthority(tx, p, doc, step);
      const type = await this.typeById(tx, doc.docTypeId);
      const active = drawn ? null : await this.userSignatures.getActive(tx, p.id);
      // A stored picture that no longer passes the image checks (written before they existed, or
      // past a size limit the operator has since lowered) is no signature at all: it must not be
      // copied onto the paper to break at print time, and a stage that needs a signature blocks
      // until the approver replaces it.
      let stored: { mime: string; bytes: Buffer } | null = null;
      if (active) {
        try {
          stored = validateSignatureImage(active.mime, active.bytes, this.limits.signatureMaxBytes);
        } catch {
          stored = null;
        }
      }
      const mark = drawn ?? stored;
      if (this.signatureRequired(type, step) && !mark) throw invalid('This stage needs the approver\u2019s signature; set yours on your account first', { signature: 'required' });
      // The amount can change between submit and approve, and the budget can change under a paper
      // already in its cycle. The same reading of the line decides here again: a decision that would
      // cross the limit is refused, and the paper stays exactly where it was.
      await this.budgets.assertAffordable(tx, doc);
      // A node can be configured to produce other papers. Those are raised here, in the same
      // transaction as the approval, and linked to this one, so the tree is never half-written.
      await this.spawnFromNode(tx, { doc, stepNo: step.stepNo, approverId: p.id });
      // Where the paper goes next is resolved once: the side its condition chooses, or the stage after
      // this one. The stage it lands in must have someone to hold it, or the decision would be thrown
      // away and the paper would sit where nobody can move it.
      const { next, branch } = await this.nextStage(tx, doc, wf, step.stepNo);
      const t = state.approve(toState(doc), wf, next ? next.stepNo : null);
      await this.assertStageHasHolder(tx, { ...doc, revision: t.revision }, wf, t.status, t.currentStep);
      // A decision that lands on no open step is a decision nobody can see, so it is refused here
      // instead of being recorded on the paper alone.
      const closed = await this.docs.closeStepInstance(tx, { documentId: id, stepNo: step.stepNo, revision: doc.revision, assigneeId: p.id, decision: 'approved', onBehalfOf, branchSide: branch?.branch ?? null });
      if (!closed) throw conflict('This stage is not open on the paper, so the approval was not recorded. Reload the paper and approve it again.', { step: 'not_open' });
      if (mark) {
        const signer = await this.users.identity(tx, p.id);
        await this.signatures.record(tx, {
          documentId: id,
          stepNo: step.stepNo,
          revision: doc.revision,
          signerId: p.id,
          onBehalfOf,
          mime: mark.mime,
          bytes: mark.bytes,
          signerName: signer?.fullName ?? '',
          signerPublicId: signer?.publicId ?? '',
          signerRoleCode: step.roleCode ?? p.roles[0] ?? 'standard_user',
        });
      }
      await this.docs.applyTransition(tx, id, t);
      await this.deadlines.closeStep(tx, { documentId: id, revision: doc.revision, stepNo: step.stepNo, outcome: 'met' });
      const behalfer = onBehalfOf ? await this.users.fullName(tx, onBehalfOf) : null;
      await this.docs.logHandover(tx, { documentId: id, stepNo: step.stepNo, kind: 'approve', actorId: p.id, ...(behalfer ? { reason: `on behalf of ${behalfer}` } : {}) });
      if (t.currentStep !== null) {
        await this.docs.openStepInstance(tx, id, t.currentStep, doc.revision);
        const stepDueAt = await this.openStepDeadline(tx, { documentId: id, revision: doc.revision, workflowId: doc.workflowId }, t.currentStep);
        await this.notifyStepHolders(tx, doc, wf, t.currentStep, type.code, stepDueAt ? { dueAt: stepDueAt.toISOString() } : {});
        await this.enterSubflow(tx, { ...doc, status: t.status, currentStep: t.currentStep }, wf, p.id);
      } else {
        await this.notifyCreator(tx, doc, t.status === 'APPROVED' ? 'approved' : 'at_purchasing', type.code);
        await this.resolveSubflowParent(tx, { ...doc, status: t.status, currentStep: null }, p.id);
      }
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'document',
        entityId: id,
        action: 'approve',
        before: { step: step.stepNo },
        after: {
          status: t.status,
          step: t.currentStep,
          signed: Boolean(mark),
          signedFrom: drawn ? 'request' : mark ? 'account' : null,
          ...(mark && active ? { signatureId: active.id, signatureLabel: active.label } : {}),
          ...(onBehalfOf ? { onBehalfOf } : {}),
          ...(via ? { viaAutomation: via } : {}),
        },
      });
      const approved = { ...doc, status: t.status, currentStep: t.currentStep };
      await this.emitAutomation(tx, {
        type: 'stage_approved',
        documentId: id,
        siteId: doc.siteId,
        actorId: p.id,
        paper: this.automationSnapshot(approved, type.code),
        trigger: { step: step.stepNo, fromStatus: doc.status, toStatus: t.status, actorId: p.id },
        dedupeKey: `stage_approved:${id}:${doc.revision}:${step.stepNo}`,
      });
      await this.emitAutomation(tx, {
        type: 'paper_status',
        documentId: id,
        siteId: doc.siteId,
        actorId: p.id,
        paper: this.automationSnapshot(approved, type.code),
        trigger: { step: t.currentStep, fromStatus: doc.status, toStatus: t.status, actorId: p.id },
        dedupeKey: `paper_status:${id}:${doc.revision}:${t.status}`,
      });
      announcement.value = { documentId: id, number: doc.number, typeCode: type.code, stepNo: step.stepNo, status: t.status, workflowId: doc.workflowId };
    });
    // A completed stage is an event another system can be told about; the queue is written after the
    // approval is committed, so a rolled-back decision is never announced.
    const announced = announcement.value;
    if (announced) {
      const node = await this.pool.query('SELECT id FROM cycle_nodes WHERE workflow_id = $1 AND step_no = $2', [announced.workflowId, announced.stepNo]);
      // The event travels through the connections the approver may use: their own, or one shared with
      // them. A person who has connected nothing sends nothing, and the call would name whose it was.
      await this.integrations?.enqueue('stage.approved', null, announced.documentId, {
        document: { id: announced.documentId, number: announced.number, type: announced.typeCode, status: announced.status },
        step: announced.stepNo,
        approver: p.id,
      }, (node.rows[0]?.id as string | undefined) ?? null, p);
    }
    return replayed;
  }

  async returnDocument(p: Principal, id: string, version: number, comment: string, to?: 'creator' | 'accounts_admin', via?: AutomationVia, idem?: IdempotentRequest | null): Promise<boolean> {
    const clean = state.validateReturnComment(comment);
    return this.runIdempotentAction(p, id, idem, { version, comment, to: to ?? null }, async (tx) => {
      const { doc, wf, step } = await this.lockInReview(tx, id, version);
      this.guardSubflowStep(step);
      const onBehalfOf = await this.stepAuthority(tx, p, doc, step);
      const t = state.returnDocument(toState(doc), wf, to);
      const closed = await this.docs.closeStepInstance(tx, { documentId: id, stepNo: step.stepNo, revision: doc.revision, assigneeId: p.id, decision: 'returned', comment: clean, onBehalfOf });
      if (!closed) throw conflict('This stage is not open on the paper, so the return was not recorded. Reload the paper and return it again.', { step: 'not_open' });
      await this.docs.applyTransition(tx, id, t, { returnedComment: clean });
      await this.deadlines.closeStep(tx, { documentId: id, revision: doc.revision, stepNo: step.stepNo, outcome: 'met' });
      await this.docs.logHandover(tx, { documentId: id, stepNo: step.stepNo, kind: 'return', actorId: p.id, reason: clean });
      const type = await this.typeById(tx, doc.docTypeId);
      // The paper goes back with a date on it: whoever has to fix it knows by when, and the notice says the same.
      const dueAt = await this.openReturnDeadline(tx, { documentId: id, revision: doc.revision });
      const due = { dueAt: dueAt.toISOString() };
      if (t.status === 'RETURNED') {
        await this.notifyCreator(tx, doc, 'returned', type.code, due);
      } else {
        await this.notifyRole(tx, doc, ROLE.ACCOUNTS_ADMIN, 'return_to_relay', type.code, due);
      }
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'document',
        entityId: id,
        action: 'return',
        before: { step: step.stepNo },
        after: { status: t.status, ...(via ? { viaAutomation: via } : {}) },
      });
      const returned = { ...doc, status: t.status, currentStep: t.currentStep };
      await this.emitAutomation(tx, {
        type: 'stage_returned',
        documentId: id,
        siteId: doc.siteId,
        actorId: p.id,
        paper: this.automationSnapshot(returned, type.code),
        trigger: { step: step.stepNo, fromStatus: doc.status, toStatus: t.status, actorId: p.id },
        dedupeKey: `stage_returned:${id}:${doc.revision}:${step.stepNo}`,
      });
      await this.emitAutomation(tx, {
        type: 'paper_status',
        documentId: id,
        siteId: doc.siteId,
        actorId: p.id,
        paper: this.automationSnapshot(returned, type.code),
        trigger: { step: t.currentStep, fromStatus: doc.status, toStatus: t.status, actorId: p.id },
        dedupeKey: `paper_status:${id}:${doc.revision}:${t.status}`,
      });
      await this.resolveSubflowParent(tx, { ...doc, status: t.status, currentStep: null }, p.id);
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
      if (doc.creatorId !== p.id || doc.status !== 'DRAFT') throw forbidden('Only your own draft can be deleted');
      if (!can(p, 'documents.deleteDraft', doc.siteId)) throw forbidden('Deleting drafts is not allowed for your account');
      // A paper raised by another paper already carries its own number; deleting it would leave a gap
      // in the series, so it is withdrawn instead.
      if (await this.links.hasParent(tx, id)) throw conflict('This paper was raised by another paper and already carries its number. Withdraw it instead of deleting it.', { document: 'has_parent' });
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'delete_draft', before: { summary: doc.summary }, after: null });
      await tx.query('DELETE FROM documents WHERE id = $1', [id]);
    });
  }

  /** Approves several documents in one go; each one is checked and decided on its own. */
  async bulkApprove(p: Principal, items: { id: string; version: number }[]): Promise<BulkApprovalResult[]> {
    if (!can(p, 'approvals.bulkApprove')) throw forbidden('Bulk approval is not allowed for your account');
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

  /**
   * Raises the papers this node is configured to produce. The configuration is data set by the GM and
   * CFO on the node, so nothing here names a document type. The child belongs to the same person and
   * factory as the parent, starts as a draft, and carries the link with its required flag.
   */
  private async spawnFromNode(tx: Tx, input: { doc: DocumentRow; stepNo: number; approverId: string }): Promise<void> {
    const node = await tx.query('SELECT id, spawns FROM cycle_nodes WHERE workflow_id = $1 AND step_no = $2', [input.doc.workflowId, input.stepNo]);
    const spawns = (node.rows[0]?.spawns ?? []) as { typeCode?: string; required?: boolean }[];
    if (!node.rows[0] || spawns.length === 0) return;
    for (const spawn of spawns) {
      const typeCode = (spawn.typeCode ?? '').trim();
      // A stage set to raise a paper it cannot raise must not pass silently: the decision and the
      // child are written together, so the reason is named here instead of leaving a paper missing.
      if (!typeCode) {
        throw invalid(`Stage ${input.stepNo} is set to raise a paper but names no document type. A GM or CFO can fix the cycle, then the stage moves.`, { spawn: 'no_type' });
      }
      const type = await this.docs.findTypeByCode(tx, typeCode);
      if (!type) {
        throw invalid(`Stage ${input.stepNo} is set to raise a ${typeCode} paper, and no document type carries that code. A GM or CFO can fix the cycle, then the stage moves.`, { spawn: 'unknown_type' });
      }
      const already = await tx.query(
        'SELECT 1 FROM document_links WHERE parent_document_id = $1 AND node_id = $2 AND child_document_id IN (SELECT id FROM documents WHERE doc_type_id = $3)',
        [input.doc.id, node.rows[0].id, type.id],
      );
      if ((already.rowCount ?? 0) > 0) continue;
      // The dependent paper starts from its parent, not from a blank form: every field the two
      // types share carries the parent's value, and the amount follows when the child's type asks
      // for one. Its summary is the parent's — the codes themselves are read live through the
      // link, so nothing copied here can go stale.
      const childFields = new Set(type.formSchema.fields.filter((f) => f.reference !== true).map((f) => f.key));
      const inherited = Object.fromEntries(
        Object.entries(input.doc.payload ?? {}).filter(([key]) => childFields.has(key)),
      );
      const child = await this.docs.insertDraft(tx, {
        type,
        siteId: input.doc.siteId,
        departmentId: input.doc.departmentId,
        creatorId: input.doc.creatorId,
        amount: type.formSchema.amountRequired ? input.doc.amount : null,
        currency: type.formSchema.amountRequired ? input.doc.currency : null,
        summary: input.doc.summary,
        payload: inherited,
      });
      // The child is a paper the approver committed to, so it takes its own number from its type's
      // series now, in this transaction, and can be followed from the moment it exists.
      const siteCode = await this.docs.siteCode(tx, input.doc.siteId);
      const number = await this.docs.issueNumber(tx, type, input.doc.siteId, siteCode, new Date().getUTCFullYear());
      await this.docs.setNumber(tx, child.id, number);
      // Born after Navision numbered the parent: the child starts with that serial, not a blank.
      if (this.referenceValues) {
        await this.referenceValues.inheritFromParent(
          tx,
          input.doc.id,
          child.id,
          type.formSchema.fields.filter((f) => f.reference === true).map((f) => f.key),
        );
      }
      await tx.query('INSERT INTO document_links (parent_document_id, child_document_id, node_id, required, created_by) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING', [
        input.doc.id,
        child.id,
        node.rows[0].id,
        spawn.required !== false,
        input.approverId,
      ]);
      await this.notifications.insertMany(tx, [{ userId: input.doc.creatorId, documentId: child.id, event: 'paper_spawned', payload: { typeCode: type.code, number, parentNumber: input.doc.number } }]);
      await this.audit.append(tx, { actorId: input.approverId, entity: 'document', entityId: child.id, action: 'spawned_from_parent', before: null, after: { parentId: input.doc.id, number, required: spawn.required !== false } });
    }
  }
}
