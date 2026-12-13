import type pg from 'pg';
import { conflict, forbidden, invalid } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { type Principal } from '../domain/authorization.js';
import * as state from '../domain/document-state.js';
import { ROLE } from '../domain/roles.js';
import { can } from '../domain/capabilities.js';
import { holdsPaperRight, PAPER_PERMISSION } from '../domain/paper-permissions.js';
import { chooseBranch } from './cycle-branch.js';
import type { DocumentRow } from '../infrastructure/repositories/document-repository.js';
import type { WorkflowDefinition } from '../domain/workflow.js';

type Tx = pg.PoolClient;
import { decodeSignature, type SignaturePayload } from '../domain/signature.js';
import { DocumentCore, toState, type DraftInput } from './document-core.js';

/**
 * The document lifecycle: drafts, the approval state machine, and withdrawal.
 * Every write here moves a document through domain/document-state transitions.
 */
export class DocumentLifecycleService extends DocumentCore {
  async createDraft(p: Principal, input: DraftInput): Promise<DocumentRow> {
    const type = await this.requireType(input.typeCode);
    if (!(await this.creatable(p, type, await this.docs.grantedTypeIds(this.pool, p.id)))) throw forbidden('Your account cannot create this document type');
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
      if (!(await this.creatable(target, type, await this.docs.grantedTypeIds(this.pool, target.id)))) throw invalid('That person cannot create this document type', { onBehalfOfId: 'type' });
      owner = target;
    }
    return withTransaction(this.pool, async (tx) => {
      const doc = await this.docs.insertDraft(tx, {
        type,
        siteId: input.siteId,
        departmentId: owner.departmentId,
        creatorId: owner.id,
        amount: input.amount ?? null,
        currency: input.currency ?? null,
        summary: input.summary,
        payload,
      });
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: doc.id, action: 'create_draft', before: null, after: { type: type.code, ...(owner.id !== p.id ? { onBehalfOf: owner.id } : {}) } });
      if (owner.id !== p.id) await this.notifications.insertMany(tx, [{ userId: owner.id, documentId: doc.id, event: 'draft_created_for_you', payload: { typeCode: type.code } }]);
      return doc;
    });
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
      await this.docs.updateContent(tx, id, {
        amount: input.amount ?? null,
        currency: input.currency ?? null,
        summary: input.summary,
        payload,
      });
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: afterSubmit ? 'edit_after_submit' : 'update_content', before: { version: doc.version }, after: { version: doc.version + 1 } });
    });
  }

  /**
   * Refuses to file a paper into a stage nobody can hold. The stage is resolvable by data the GM or
   * CFO set (the department manager, the role at the factory), so the message names the stage and
   * the reason instead of letting the paper disappear into an empty desk.
   */
  private async assertStageHasHolder(
    tx: Tx,
    doc: DocumentRow,
    wf: WorkflowDefinition,
    status: string,
    stepNo: number | null,
  ): Promise<void> {
    if (status !== 'IN_REVIEW' || stepNo === null) return;
    const step = wf.steps.find((s) => s.stepNo === stepNo);
    if (!step) return;
    const holders = await this.stepHolderIds(tx, doc, step);
    if (holders.length > 0) return;
    const reason =
      step.resolver === 'creator_department_manager'
        ? 'the department manager of the creator\u2019s department is not set'
        : step.resolver === 'creator_factory_manager'
          ? 'no factory manager is assigned to this factory'
          : `no active account at this factory holds the ${step.roleCode} position`;
    throw invalid(`Stage ${stepNo} would reach nobody: ${reason}. A GM or CFO can fix it, then the paper moves.`, {
      step: 'no_holder',
    });
  }

  async submit(p: Principal, id: string, version: number): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const doc = await this.lockOwned(tx, id, version);
      const wf = await this.docs.loadWorkflow(tx, doc.workflowId);
      const type = await this.typeById(tx, doc.docTypeId);
      this.validatePayload(type, doc.payload);
      if (type.formSchema.amountRequired && !doc.amount) throw invalid('Amount is required', { amount: 'required' });
      if (type.minAttachments > 0) {
        const have = Number((await tx.query('SELECT count(*) AS n FROM attachments WHERE document_id = $1', [id])).rows[0].n);
        if (have < type.minAttachments) throw invalid(`This document type needs at least ${type.minAttachments} attachment(s)`, { attachments: 'required' });
      }
      // A paper raised from another paper cannot move until that parent is approved, where the link
      // says it must be. The rule is data, set on the node, not a chain in the code.
      await this.links.assertParentsAllowSubmit(tx, id);
      const t = state.submit(toState(doc), wf, p.id);
      // A paper filed into a stage that resolves to nobody can never be moved again by anyone, so
      // it is refused here with the reason, not discovered later by the person who cannot act.
      await this.assertStageHasHolder(tx, { ...doc, revision: t.revision }, wf, t.status, t.currentStep);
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
      // A paper enters the world once, when it first leaves the writer's hands.
      if (firstSubmit) await this.notices.paperCreated(tx, { doc: { ...doc, number }, wf, typeCode: type.code, firstStepNo: t.currentStep! });
    });
  }

  async receive(p: Principal, id: string, version: number): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const { doc, step } = await this.lockInReview(tx, id, version);
      await this.requireStepAuthority(tx, p, doc, step);
      if (step.actionKind !== 'receive_and_approve') throw conflict('This step does not need to be marked as received');
      if (!(await this.docs.markReceived(tx, id, step.stepNo, doc.revision, p.id))) throw conflict('Step already received');
      await this.docs.logHandover(tx, { documentId: id, stepNo: step.stepNo, kind: 'receive', actorId: p.id });
      await this.docs.touch(tx, id);
    });
  }

  /**
   * Approves the current stage. When the stage or the type asks for a signature, the approver's own
   * signature is applied: the picture they set once on their account, or the one drawn in this
   * request. The mark is stamped with their name, Flow ID and position at that moment.
   */
  async approve(p: Principal, id: string, version: number, signature?: SignaturePayload | null): Promise<void> {
    const drawn = decodeSignature(signature, this.limits.signatureMaxBytes);
    // What other systems are told once the approval has committed, so a queued call never describes a
    // decision that rolled back.
    const announcement: { value: { documentId: string; number: string | null; typeCode: string; stepNo: number; status: string; workflowId: string } | null } = { value: null };
    await withTransaction(this.pool, async (tx) => {
      const { doc, wf, step } = await this.lockInReview(tx, id, version);
      const onBehalfOf = await this.stepAuthority(tx, p, doc, step);
      const type = await this.typeById(tx, doc.docTypeId);
      const mark = drawn ?? (await this.userSignatures.get(tx, p.id));
      if (this.signatureRequired(type, step) && !mark) throw invalid('This stage needs the approver\u2019s signature; set yours on your account first', { signature: 'required' });
      // A node can be configured to produce other papers. Those are raised here, in the same
      // transaction as the approval, and linked to this one, so the tree is never half-written.
      await this.spawnFromNode(tx, { doc, stepNo: step.stepNo, approverId: p.id });
      // A node can carry a true/false condition: the paper follows the side it satisfies, which may
      // skip stages. With no condition the paper takes its normal next stage.
      const branch = await chooseBranch(tx, { workflowId: doc.workflowId, stepNo: step.stepNo, paper: { amount: doc.amount, payload: doc.payload } });
      const t = state.approve(toState(doc), wf, branch ? branch.nextStep : undefined);
      await this.assertStageHasHolder(tx, { ...doc, revision: t.revision }, wf, t.status, t.currentStep);
      await this.docs.closeStepInstance(tx, { documentId: id, stepNo: step.stepNo, revision: doc.revision, assigneeId: p.id, decision: 'approved', onBehalfOf });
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
          signerRoleCode: step.roleCode,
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
      } else {
        await this.notifyCreator(tx, doc, t.status === 'APPROVED' ? 'approved' : 'at_purchasing', type.code);
      }
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'approve', before: { step: step.stepNo }, after: { status: t.status, step: t.currentStep, signed: Boolean(mark), signedFrom: drawn ? 'request' : mark ? 'account' : null } });
      announcement.value = { documentId: id, number: doc.number, typeCode: type.code, stepNo: step.stepNo, status: t.status, workflowId: doc.workflowId };
    });
    // A completed stage is an event another system can be told about; the queue is written after the
    // approval is committed, so a rolled-back decision is never announced.
    const announced = announcement.value;
    if (announced) {
      const node = await this.pool.query('SELECT id FROM cycle_nodes WHERE workflow_id = $1 AND step_no = $2', [announced.workflowId, announced.stepNo]);
      await this.integrations?.enqueue('stage.approved', null, announced.documentId, {
        document: { id: announced.documentId, number: announced.number, type: announced.typeCode, status: announced.status },
        step: announced.stepNo,
        approver: p.id,
      }, (node.rows[0]?.id as string | undefined) ?? null);
    }
  }

  async returnDocument(p: Principal, id: string, version: number, comment: string, to?: 'creator' | 'accounts_admin'): Promise<void> {
    const clean = state.validateReturnComment(comment);
    await withTransaction(this.pool, async (tx) => {
      const { doc, wf, step } = await this.lockInReview(tx, id, version);
      const onBehalfOf = await this.stepAuthority(tx, p, doc, step);
      const t = state.returnDocument(toState(doc), wf, to);
      await this.docs.closeStepInstance(tx, { documentId: id, stepNo: step.stepNo, revision: doc.revision, assigneeId: p.id, decision: 'returned', comment: clean, onBehalfOf });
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
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'return', before: { step: step.stepNo }, after: { status: t.status } });
    });
  }

  async withdraw(p: Principal, id: string, version: number): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const doc = await this.lockOwned(tx, id, version);
      const t = state.withdraw(toState(doc), p.id);
      await this.docs.applyTransition(tx, id, t);
      await this.deadlines.closeAllOpen(tx, id, 'superseded');
      await this.docs.logHandover(tx, { documentId: id, stepNo: null, kind: 'withdraw', actorId: p.id });
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'withdraw', before: { status: doc.status }, after: { status: t.status } });
    });
  }

  async deleteDraft(p: Principal, id: string, version: number): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const doc = await this.lockOwned(tx, id, version);
      if (doc.creatorId !== p.id || doc.status !== 'DRAFT') throw forbidden('Only your own draft can be deleted');
      if (!can(p, 'documents.deleteDraft', doc.siteId)) throw forbidden('Deleting drafts is not allowed for your account');
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'delete_draft', before: { summary: doc.summary }, after: null });
      await tx.query('DELETE FROM documents WHERE id = $1', [id]);
    });
  }

  /** Approves several documents in one go; each one is checked and decided on its own. */
  async bulkApprove(p: Principal, items: { id: string; version: number }[]): Promise<{ id: string; ok: boolean; error?: string }[]> {
    if (!can(p, 'approvals.bulkApprove')) throw forbidden('Bulk approval is not allowed for your account');
    const out: { id: string; ok: boolean; error?: string }[] = [];
    for (const it of items) {
      try {
        await this.approve(p, it.id, it.version);
        out.push({ id: it.id, ok: true });
      } catch (e) {
        out.push({ id: it.id, ok: false, error: e instanceof Error ? e.message : 'failed' });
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
    if (spawns.length === 0) return;
    for (const spawn of spawns) {
      if (!spawn.typeCode) continue;
      const type = await this.docs.findTypeByCode(tx, spawn.typeCode);
      if (!type) continue;
      const already = await tx.query(
        'SELECT 1 FROM document_links WHERE parent_document_id = $1 AND node_id = $2 AND child_document_id IN (SELECT id FROM documents WHERE doc_type_id = $3)',
        [input.doc.id, node.rows[0].id, type.id],
      );
      if ((already.rowCount ?? 0) > 0) continue;
      const child = await this.docs.insertDraft(tx, {
        type,
        siteId: input.doc.siteId,
        departmentId: input.doc.departmentId,
        creatorId: input.doc.creatorId,
        amount: null,
        currency: null,
        summary: `${type.code} · ${input.doc.summary}`,
        payload: {},
      });
      await tx.query('INSERT INTO document_links (parent_document_id, child_document_id, node_id, required, created_by) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING', [
        input.doc.id,
        child.id,
        node.rows[0].id,
        spawn.required !== false,
        input.approverId,
      ]);
      await this.notifications.insertMany(tx, [{ userId: input.doc.creatorId, documentId: child.id, event: 'paper_spawned', payload: { typeCode: type.code, parentNumber: input.doc.number } }]);
      await this.audit.append(tx, { actorId: input.approverId, entity: 'document', entityId: child.id, action: 'spawned_from_parent', before: null, after: { parentId: input.doc.id, required: spawn.required !== false } });
    }
  }
}
