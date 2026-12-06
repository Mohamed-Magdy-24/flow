import type pg from 'pg';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import {
  canActOnBehalf,
  canActOnStep,
  canCreateType,
  canRelay,
  canView,
  hasAnyRole,
  hasSiteAccess,
  type Principal,
  type StepContext,
} from '../domain/authorization.js';
import { canOpenDocument } from './document-visibility.js';
import * as state from '../domain/document-state.js';
import { buildPayloadValidator } from '../domain/form-schema.js';
import type { WorkflowDefinition, WorkflowStep } from '../domain/workflow.js';
import { ROLE, TOP_APPROVER_SQL } from '../domain/roles.js';
import { PAYMENT_BLOCKED_ROLES } from '../domain/permissions.js';
import { can } from '../domain/capabilities.js';
import type {
  DocumentRepository,
  DocumentRow,
  DocumentTypeRow,
  ListFilters,
  ListItem,
} from '../infrastructure/repositories/document-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { DelegationRepository } from '../infrastructure/repositories/delegation-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';

export interface DraftInput {
  typeCode: string;
  siteId: string;
  summary: string;
  amount?: string | null | undefined;
  currency?: string | null | undefined;
  payload: Record<string, unknown>;
  onBehalfOfId?: string | undefined;
}

export interface Page {
  limit: number;
  offset: number;
  /** Matches are counted only up to this many rows. */
  totalCap: number;
}

type Tx = pg.PoolClient;

export class DocumentService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly docs: DocumentRepository,
    private readonly users: UserRepository,
    private readonly audit: AuditRepository,
    private readonly notifications: NotificationRepository,
    private readonly delegations: DelegationRepository,
  ) {}

  /** A type is creatable through its creator roles or through an explicit grant on the account. */
  private async creatable(p: Principal, t: DocumentTypeRow, granted: string[]): Promise<boolean> {
    return (canCreateType(p, t.creatorRoles) || granted.includes(t.id));
  }

  async listTypes(p: Principal): Promise<DocumentTypeRow[]> {
    const [all, granted] = await Promise.all([this.docs.listTypes(this.pool), this.docs.grantedTypeIds(this.pool, p.id)]);
    const out: DocumentTypeRow[] = [];
    for (const t of all) if (await this.creatable(p, t, granted)) out.push(t);
    return out;
  }

  async createDraft(p: Principal, input: DraftInput): Promise<DocumentRow> {
    const type = await this.requireType(input.typeCode);
    if (!(await this.creatable(p, type, await this.docs.grantedTypeIds(this.pool, p.id)))) throw forbidden('Your account cannot create this document type');
    if (!p.siteIds.includes(input.siteId)) throw forbidden('No access to this factory');
    // Per-account switch on top of type and factory grants; default allows exactly what the grants allow.
    if (!can(p, 'documents.create', input.siteId)) throw forbidden('Creating documents is disabled for this account');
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
      const t = state.submit(toState(doc), wf, p.id);
      if (!doc.number) {
        const siteCode = await this.docs.siteCode(tx, doc.siteId);
        const number = await this.docs.issueNumber(tx, type, doc.siteId, siteCode, new Date().getUTCFullYear());
        await this.docs.setNumber(tx, id, number);
      }
      await this.docs.applyTransition(tx, id, t, { submittedAt: true });
      await this.docs.openStepInstance(tx, id, t.currentStep!, t.revision);
      await this.docs.logHandover(tx, { documentId: id, stepNo: t.currentStep, kind: 'submit', actorId: p.id });
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'submit', before: { status: doc.status }, after: { status: t.status, step: t.currentStep } });
      await this.notifyStepHolders(tx, { ...doc, revision: t.revision }, wf, t.currentStep!, type.code);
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

  async approve(p: Principal, id: string, version: number): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const { doc, wf, step } = await this.lockInReview(tx, id, version);
      const onBehalfOf = await this.stepAuthority(tx, p, doc, step);
      const t = state.approve(toState(doc), wf);
      await this.docs.closeStepInstance(tx, { documentId: id, stepNo: step.stepNo, revision: doc.revision, assigneeId: p.id, decision: 'approved', onBehalfOf });
      await this.docs.applyTransition(tx, id, t);
      const behalfer = onBehalfOf ? await this.users.fullName(tx, onBehalfOf) : null;
      await this.docs.logHandover(tx, { documentId: id, stepNo: step.stepNo, kind: 'approve', actorId: p.id, ...(behalfer ? { reason: `on behalf of ${behalfer}` } : {}) });
      const type = await this.typeById(tx, doc.docTypeId);
      if (t.currentStep !== null) {
        await this.docs.openStepInstance(tx, id, t.currentStep, doc.revision);
        await this.notifyStepHolders(tx, doc, wf, t.currentStep, type.code);
      } else {
        await this.notifyCreator(tx, doc, t.status === 'APPROVED' ? 'approved' : 'at_purchasing', type.code);
      }
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'approve', before: { step: step.stepNo }, after: { status: t.status, step: t.currentStep } });
    });
  }

  async returnDocument(p: Principal, id: string, version: number, comment: string): Promise<void> {
    const clean = state.validateReturnComment(comment);
    await withTransaction(this.pool, async (tx) => {
      const { doc, wf, step } = await this.lockInReview(tx, id, version);
      const onBehalfOf = await this.stepAuthority(tx, p, doc, step);
      const t = state.returnDocument(toState(doc), wf);
      await this.docs.closeStepInstance(tx, { documentId: id, stepNo: step.stepNo, revision: doc.revision, assigneeId: p.id, decision: 'returned', comment: clean, onBehalfOf });
      await this.docs.applyTransition(tx, id, t, { returnedComment: clean });
      await this.docs.logHandover(tx, { documentId: id, stepNo: step.stepNo, kind: 'return', actorId: p.id, reason: clean });
      const type = await this.typeById(tx, doc.docTypeId);
      if (t.status === 'RETURNED') {
        await this.notifyCreator(tx, doc, 'returned', type.code);
      } else {
        await this.notifyRole(tx, doc, ROLE.ACCOUNTS_ADMIN, 'return_to_relay', type.code);
      }
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'return', before: { step: step.stepNo }, after: { status: t.status } });
    });
  }

  /** Data for the printable voucher / PDF export (spec 8.4). */
  async voucher(p: Principal, id: string) {
    const detail = await this.detail(p, id);
    if (!can(p, 'documents.exportPdf', detail.siteId)) throw forbidden('PDF export is not allowed for your account');
    const type = await this.typeById(this.pool, detail.docTypeId);
    return { detail, typeNameEn: type.nameEn, typeNameAr: type.nameAr };
  }

  /** Treasury marks an approved monetary voucher (CDV/PCV) as paid with a reference. */
  async pay(p: Principal, id: string, version: number, reference: string, note: string | undefined): Promise<void> {
    const ref = reference.trim();
    if (ref.length < 2 || ref.length > 120) throw invalid('Payment reference length is out of range', { reference: 'length' });
    await withTransaction(this.pool, async (tx) => {
      const doc = await this.docs.lock(tx, id);
      if (!doc) throw notFound('Document not found');
      if (doc.version !== version) throw conflict('Document changed, reload and retry');
      const t = state.pay(toState(doc));
      const type = await this.typeById(tx, doc.docTypeId);
      if (!['CDV', 'PCV'].includes(type.code)) throw invalid('Only monetary vouchers can be marked paid');
      if (!can(p, 'documents.pay') || hasAnyRole(p, PAYMENT_BLOCKED_ROLES)) throw forbidden('Only the treasury officer can mark paid');
      if (!hasSiteAccess(p, doc.siteId)) throw forbidden('No access to this factory');
      if (!(await this.docs.recordPayment(tx, id, ref, note?.trim() ? note.trim() : null, p.id))) throw conflict('Document is already marked paid');
      await this.docs.applyTransition(tx, id, t);
      await this.docs.logHandover(tx, { documentId: id, stepNo: null, kind: 'pay', actorId: p.id, reason: ref });
      await this.notifyCreator(tx, doc, 'paid', type.code);
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'pay', before: { status: doc.status }, after: { status: t.status, reference: ref } });
    });
  }

  /** Purchasing manager closes an approved requisition: AT_PURCHASING -> APPROVED. */
  async purchase(p: Principal, id: string, version: number, note: string | undefined): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const doc = await this.docs.lock(tx, id);
      if (!doc) throw notFound('Document not found');
      if (doc.version !== version) throw conflict('Document changed, reload and retry');
      if (!can(p, 'documents.purchase')) throw forbidden('Only purchasing can mark purchased');
      if (!hasSiteAccess(p, doc.siteId)) throw forbidden('No access to this factory');
      const t = state.purchase(toState(doc));
      await this.docs.applyTransition(tx, id, t);
      await this.docs.logHandover(tx, { documentId: id, stepNo: null, kind: 'purchase', actorId: p.id, reason: note?.trim() ? note.trim() : undefined });
      const type = await this.typeById(tx, doc.docTypeId);
      await this.notifyCreator(tx, doc, 'purchased', type.code);
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'purchase', before: { status: doc.status }, after: { status: t.status } });
    });
  }

  /** CFO/GM cancels an in-review document with a mandatory reason; the creator is notified. */
  async cancel(p: Principal, id: string, version: number, reason: string): Promise<void> {
    const clean = state.validateReturnComment(reason);
    await withTransaction(this.pool, async (tx) => {
      const doc = await this.docs.lock(tx, id);
      if (!doc) throw notFound('Document not found');
      if (doc.version !== version) throw conflict('Document changed, reload and retry');
      if (!can(p, 'documents.cancel')) throw forbidden('Only finance leadership can cancel a document in review');
      if (!hasSiteAccess(p, doc.siteId)) throw forbidden('No access to this factory');
      const t = state.cancel(toState(doc));
      await this.docs.applyTransition(tx, id, t, { returnedComment: clean });
      await this.docs.logHandover(tx, { documentId: id, stepNo: doc.currentStep, kind: 'cancel', actorId: p.id, reason: clean });
      const type = await this.typeById(tx, doc.docTypeId);
      await this.notifyCreator(tx, doc, 'cancelled', type.code);
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'cancel', before: { status: doc.status, step: doc.currentStep }, after: { status: t.status } });
    });
  }

  async relay(p: Principal, id: string, version: number, note: string | undefined): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const doc = await this.docs.lock(tx, id);
      if (!doc) throw notFound('Document not found');
      if (doc.version !== version) throw conflict('Document changed, reload and retry');
      if (!canRelay(p, doc.siteId)) throw forbidden('Only Accounts Admin can relay returns');
      const t = state.relay(toState(doc));
      const merged = note?.trim() ? `${doc.returnedComment ?? ''}\n\n${note.trim()}`.trim() : doc.returnedComment;
      await this.docs.applyTransition(tx, id, t, { returnedComment: merged });
      await this.docs.logHandover(tx, { documentId: id, stepNo: null, kind: 'relay', actorId: p.id, reason: note?.trim() || undefined });
      const type = await this.typeById(tx, doc.docTypeId);
      await this.notifyCreator(tx, doc, 'returned', type.code);
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'relay', before: { status: doc.status }, after: { status: t.status } });
    });
  }

  async withdraw(p: Principal, id: string, version: number): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const doc = await this.lockOwned(tx, id, version);
      const t = state.withdraw(toState(doc), p.id);
      await this.docs.applyTransition(tx, id, t);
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

  /** Share a document you can open with one more colleague (read access only). */
  async forward(p: Principal, id: string, toUserId: string): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const doc = await this.docs.detail(tx, id);
      if (!doc) throw notFound('Document not found');
      if (!can(p, 'documents.forward', doc.siteId)) throw forbidden('Forwarding documents is not allowed for your account');
      if (doc.status === 'DRAFT') throw forbidden('Drafts cannot be forwarded');
      if (!(await canOpenDocument(tx, this.docs, p, doc))) throw notFound('Document not found');
      const target = await this.users.loadPrincipal(tx, toUserId);
      if (!target || toUserId === p.id) throw invalid('Choose another colleague', { userId: 'unknown' });
      if (!target.siteIds.includes(doc.siteId) && !can(p, 'visibility.otherFactories')) throw forbidden('That colleague is outside this factory');
      await tx.query('INSERT INTO document_shares (document_id, user_id, granted_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [id, toUserId, p.id]);
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'forward', before: null, after: { toUserId } });
      await this.notifications.insertMany(tx, [{ userId: toUserId, documentId: id, event: 'document_forwarded', payload: { typeCode: doc.typeCode } }]);
    });
  }

  /** Hands the current step to a named colleague who holds the same step role: they are told, the move is audited. Nobody gains authority they did not already have. */
  async reassign(p: Principal, id: string, version: number, toUserId: string): Promise<void> {
    await withTransaction(this.pool, async (tx) => {
      const { doc, step } = await this.lockInReview(tx, id, version);
      if (!can(p, 'approvals.reassign', doc.siteId)) throw forbidden('Reassigning is not allowed for your account');
      await this.requireStepAuthority(tx, p, doc, step);
      const holders = await this.currentStepHolderIds(tx, id);
      if (!holders || toUserId === p.id || !holders.holderIds.includes(toUserId)) throw invalid('That colleague cannot act on this step', { userId: 'ineligible' });
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'reassign', before: { step: step.stepNo }, after: { toUserId } });
      await this.notifications.insertMany(tx, [{ userId: toUserId, documentId: id, event: 'document_reassigned', payload: { typeCode: holders.typeCode } }]);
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

  /** Emergency read of any document: CFO only, reason required, logged and announced to the CFO and GM. */
  async breakGlass(p: Principal, id: string, reason: string) {
    if (!can(p, 'security.breakGlass')) throw forbidden('Break-glass access is not allowed for your account');
    if (reason.trim().length < 10) throw invalid('Give a reason of at least 10 characters', { reason: 'short' });
    const doc = await this.docs.detail(this.pool, id);
    if (!doc) throw notFound('Document not found');
    await withTransaction(this.pool, async (tx) => {
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'break_glass', before: null, after: { reason: reason.trim() } });
      const top = await tx.query(`SELECT DISTINCT ur.user_id FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE r.code IN (${TOP_APPROVER_SQL})`);
      await this.notifications.insertMany(tx, top.rows.map((x) => ({ userId: x.user_id as string, documentId: id, event: 'break_glass', payload: { by: p.id, reason: reason.trim() } })));
    });
    return this.detail(p, id, true);
  }

  /** Hides the creator's and the handlers' names unless the account holds the matching capability (own documents stay named). */
  maskNames<T extends { creatorUserId?: string; creatorName?: string; creatorPublicId?: string; creatorHasAvatar?: boolean }>(p: Principal, item: T): T {
    if (can(p, 'documents.viewCreator') || item.creatorUserId === p.id) return item;
    return { ...item, creatorName: '', creatorPublicId: '', creatorHasAvatar: false };
  }

  list(p: Principal, f: ListFilters, page: Page, mineOnly: boolean): Promise<{ items: ListItem[]; total: number; totalCapped: boolean }> {
    if (f.activeSiteId && !hasSiteAccess(p, f.activeSiteId)) throw forbidden('No access to this factory');
    return this.docs.list(this.pool, p, f, page, mineOnly).then((r) => ({ ...r, items: r.items.map((i) => this.maskNames(p, i)) }));
  }

  inbox(p: Principal, activeSiteId: string | undefined, page: Page): Promise<{ items: ListItem[]; total: number; totalCapped: boolean }> {
    // Per-account switch for the approval queue; default shows exactly what the roles show.
    if (!can(p, 'visibility.pipeline')) throw forbidden('The approval pipeline is disabled for this account');
    if (activeSiteId && !hasSiteAccess(p, activeSiteId)) throw forbidden('No access to this factory');
    return this.docs.inbox(this.pool, p, activeSiteId, page).then((r) => ({ ...r, items: r.items.map((i) => this.maskNames(p, i)) }));
  }

  async detail(p: Principal, id: string, bypassView = false) {
    const doc = await this.docs.detail(this.pool, id);
    if (!doc) throw notFound('Document not found');
    const wf = await this.docs.loadWorkflow(this.pool, doc.workflowId);
    const step = wf.steps.find((s) => s.stepNo === doc.currentStep) ?? null;
    let actionable = false;
    let onBehalfOfName: string | null = null;
    if (step && doc.status === 'IN_REVIEW') {
      actionable = canActOnStep(p, step, await this.stepContext(this.pool, doc));
      if (!actionable) {
        const delegatorIds = await this.delegations.activeDelegatorIds(this.pool, p.id, doc.docTypeId);
        const delegators: Principal[] = [];
        for (const delegatorId of delegatorIds) {
          const dp = await this.users.loadPrincipal(this.pool, delegatorId);
          if (dp) delegators.push(dp);
        }
        const onBehalfOf = delegators.length > 0 ? canActOnBehalf(p, delegators, step, await this.stepContext(this.pool, doc)) : null;
        if (onBehalfOf) {
          actionable = true;
          onBehalfOfName = await this.users.fullName(this.pool, onBehalfOf);
        }
      }
    }
    // The step is theirs to act on only while the approval switch is on for this factory; seeing the document does not depend on it.
    const mayAct = actionable && can(p, 'documents.approve', doc.siteId);
    const relayable = doc.status === 'RETURNED_TO_ADMIN' && canRelay(p, doc.siteId);
    const shared = !bypassView && !canView(p, doc) && !actionable && !relayable ? (await this.pool.query('SELECT 1 FROM document_shares WHERE document_id = $1 AND user_id = $2', [id, p.id])).rows.length > 0 : false;
    if (!bypassView && !canView(p, doc) && !actionable && !relayable && !shared) throw notFound('Document not found');
    const timeline = await this.docs.timeline(this.pool, id);
    const payment = await this.docs.payment(this.pool, id);
    const docType = await this.typeById(this.pool, doc.docTypeId);
    const pendingHolders = step && doc.status === 'IN_REVIEW' ? await this.pendingHolderNames(doc, step) : [];
    // "Where is it now": only for accounts holding the tracking capability.
    let where: { step: number; roleCode: string; since: string; hours: number; holders: { id: string; name: string; onBehalfOfName?: string }[] } | null = null;
    if (can(p, 'tracking.view') && step && doc.status === 'IN_REVIEW') {
      const cur = timeline.steps.find((x) => x.step_no === step.stepNo && x.revision === doc.revision && x.decided_at === null) as { assigned_at?: Date } | undefined;
      const since = cur?.assigned_at ?? doc.createdAt;
      if (since) where = { step: step.stepNo, roleCode: step.roleCode, since: new Date(since).toISOString(), hours: Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 3_600_000)), holders: pendingHolders };
    }
    const names = can(p, 'documents.viewHandlers');
    const hide = (v: string | null | undefined) => (names ? v ?? null : null);
    const masked = this.maskNames(p, { ...doc, creatorUserId: doc.creatorId });
    return {
      ...masked,
      pendingHolders: names ? pendingHolders : pendingHolders.map((h) => ({ id: h.id, name: '' })),
      where: where && !names ? { ...where, holders: where.holders.map((h) => ({ id: h.id, name: '' })) } : where,
      payment,
      minAttachments: docType.minAttachments,
      onBehalfOfName,
      actions: {
        approve: mayAct,
        receive: mayAct && step !== null && step.actionKind === 'receive_and_approve' && !(await this.docs.currentStepReceived(this.pool, id, step.stepNo, doc.revision)),
        return: mayAct,
        relay: relayable,
        edit: state.canEdit(toState(doc), p.id) || (doc.status === 'IN_REVIEW' && doc.creatorId === p.id && can(p, 'documents.editAfterSubmit', doc.siteId)),
        delete: doc.status === 'DRAFT' && doc.creatorId === p.id && can(p, 'documents.deleteDraft', doc.siteId),
        forward: doc.status !== 'DRAFT' && can(p, 'documents.forward', doc.siteId),
        reassign: actionable && can(p, 'approvals.reassign', doc.siteId),
        submit: state.canEdit(toState(doc), p.id),
        withdraw: state.canEdit(toState(doc), p.id),
        cancel: doc.status === 'IN_REVIEW' && can(p, 'documents.cancel') && hasSiteAccess(p, doc.siteId),
        purchase: doc.status === 'AT_PURCHASING' && can(p, 'documents.purchase') && hasSiteAccess(p, doc.siteId),
        exportPdf: can(p, 'documents.exportPdf', doc.siteId),
        chat: can(p, 'communication.chat', doc.siteId),
        pay:
          doc.status === 'APPROVED' &&
          ['CDV', 'PCV'].includes(docType.code) &&
          !payment &&
          can(p, 'documents.pay') &&
          !hasAnyRole(p, PAYMENT_BLOCKED_ROLES) &&
          hasSiteAccess(p, doc.siteId),
      },
      steps: names ? timeline.steps : timeline.steps.map((x) => ({ ...x, assignee_name: hide(x.assignee_name as string | null), on_behalf_name: hide(x.on_behalf_name as string | null) })),
      handover: names ? timeline.handover : timeline.handover.map((x) => ({ ...x, actor_name: '', reason: null })),
      workflowSteps: wf.steps,
    };
  }

  // ---- internals ----

  private validatePayload(type: DocumentTypeRow, payload: Record<string, unknown>): Record<string, unknown> {
    const result = buildPayloadValidator(type.formSchema).safeParse(payload);
    if (!result.success) {
      const fields: Record<string, string> = {};
      for (const issue of result.error.issues) fields[String(issue.path[0] ?? '_')] = issue.code;
      throw invalid('Payload does not match the document form', fields);
    }
    return result.data as Record<string, unknown>;
  }

  private async requireType(code: string): Promise<DocumentTypeRow> {
    const type = await this.docs.findTypeByCode(this.pool, code);
    if (!type) throw notFound('Unknown document type');
    return type;
  }

  private async typeById(db: pg.Pool | Tx, id: string): Promise<DocumentTypeRow> {
    const found = await this.docs.findTypeById(db, id);
    if (!found) throw notFound('Unknown document type');
    return found;
  }

  private async lockOwned(tx: Tx, id: string, version: number): Promise<DocumentRow> {
    const doc = await this.docs.lock(tx, id);
    if (!doc) throw notFound('Document not found');
    if (doc.version !== version) throw conflict('Document changed, reload and retry');
    return doc;
  }

  private async lockInReview(tx: Tx, id: string, version: number) {
    const doc = await this.lockOwned(tx, id, version);
    if (doc.status !== 'IN_REVIEW') throw conflict('Document is not in review');
    const wf = await this.docs.loadWorkflow(tx, doc.workflowId);
    const step = state.stepFor(wf, doc.currentStep);
    return { doc, wf, step };
  }

  private async stepContext(db: pg.Pool | Tx, doc: DocumentRow): Promise<StepContext> {
    return {
      creatorId: doc.creatorId,
      siteId: doc.siteId,
      departmentManagerId: await this.docs.departmentManagerId(db, doc.departmentId),
      priorApproverIds: await this.docs.priorApproverIds(db, doc.id, doc.revision),
    };
  }

  /** Direct step authority, or a delegator whose active delegation covers this document (spec 4.6). */
  private async stepAuthority(tx: Tx, p: Principal, doc: DocumentRow, step: WorkflowStep): Promise<string | null> {
    // Per-account switch on top of the step role; default allows exactly what the role allows.
    if (!can(p, 'documents.approve', doc.siteId)) throw forbidden('Acting on approval steps is disabled for this account');
    const ctx = await this.stepContext(tx, doc);
    if (canActOnStep(p, step, ctx)) return null;
    const delegatorIds = await this.delegations.activeDelegatorIds(tx, p.id, doc.docTypeId);
    if (delegatorIds.length === 0) throw forbidden('You cannot act on this step');
    const delegators: Principal[] = [];
    for (const id of delegatorIds) {
      const dp = await this.users.loadPrincipal(tx, id);
      if (dp) delegators.push(dp);
    }
    const onBehalfOf = canActOnBehalf(p, delegators, step, ctx);
    if (!onBehalfOf) throw forbidden('You cannot act on this step');
    return onBehalfOf;
  }

  private async requireStepAuthority(tx: Tx, p: Principal, doc: DocumentRow, step: WorkflowStep): Promise<void> {
    await this.stepAuthority(tx, p, doc, step);
  }

  /** People who can act on the document's current step now, for reminders and escalation. */
  async currentStepHolderIds(db: pg.Pool | Tx, documentId: string): Promise<{ doc: DocumentRow; typeCode: string; holderIds: string[] } | null> {
    const doc = await this.docs.detail(db, documentId);
    if (!doc || doc.status !== 'IN_REVIEW' || doc.currentStep === null) return null;
    const wf = await this.docs.loadWorkflow(db, doc.workflowId);
    const step = wf.steps.find((s) => s.stepNo === doc.currentStep);
    if (!step) return null;
    const ctx = await this.stepContext(db, doc);
    const holders =
      step.resolver === 'creator_department_manager'
        ? ctx.departmentManagerId ? [ctx.departmentManagerId] : []
        : await this.users.listByRoleAtSite(db, step.roleCode, doc.siteId);
    return { doc, typeCode: doc.typeCode, holderIds: holders.filter((id) => id !== doc.creatorId && !ctx.priorApproverIds.includes(id)) };
  }

  /** Names of the people who can act on the current step now (same rules as canActOnStep). */
  private async pendingHolderNames(doc: DocumentRow, step: { roleCode: string; resolver: string }): Promise<{ id: string; name: string; onBehalfOfName?: string }[]> {
    const ctx = await this.stepContext(this.pool, doc);
    const holders =
      step.resolver === 'creator_department_manager'
        ? ctx.departmentManagerId ? [ctx.departmentManagerId] : []
        : await this.users.listByRoleAtSite(this.pool, step.roleCode, doc.siteId);
    const out: { id: string; name: string; onBehalfOfName?: string }[] = [];
    const eligible: string[] = [];
    for (const id of holders) {
      if (id === doc.creatorId || ctx.priorApproverIds.includes(id)) continue;
      const name = await this.users.fullName(this.pool, id);
      if (name) {
        out.push({ id, name });
        eligible.push(id);
      }
    }
    // Active delegates of those holders can act too (same exclusions as canActOnBehalf).
    const delegates = await this.delegations.activeDelegatesOf(this.pool, eligible, doc.docTypeId);
    for (const d of delegates) {
      if (d.delegateId === doc.creatorId || ctx.priorApproverIds.includes(d.delegateId) || out.some((o) => o.id === d.delegateId)) continue;
      const name = await this.users.fullName(this.pool, d.delegateId);
      const via = await this.users.fullName(this.pool, d.delegatorId);
      if (name) out.push({ id: d.delegateId, name, ...(via ? { onBehalfOfName: via } : {}) });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }

  private async notifyStepHolders(tx: Tx, doc: DocumentRow, wf: WorkflowDefinition, stepNo: number, typeCode: string): Promise<void> {
    const step = wf.steps.find((s) => s.stepNo === stepNo);
    if (!step) return;
    const ctx = await this.stepContext(tx, doc);
    let holders: string[];
    if (step.resolver === 'creator_department_manager') {
      holders = ctx.departmentManagerId ? [ctx.departmentManagerId] : [];
    } else {
      holders = await this.users.listByRoleAtSite(tx, step.roleCode, doc.siteId);
    }
    const eligible = holders.filter((id) => id !== doc.creatorId && !ctx.priorApproverIds.includes(id));
    await this.notifications.insertMany(
      tx,
      eligible.map((userId) => ({ userId, documentId: doc.id, event: 'awaiting_action', payload: { typeCode, step: stepNo } })),
    );
  }

  private notifyCreator(tx: Tx, doc: DocumentRow, event: string, typeCode: string): Promise<void> {
    return this.notifications.insertMany(tx, [{ userId: doc.creatorId, documentId: doc.id, event, payload: { typeCode } }]);
  }

  private async notifyRole(tx: Tx, doc: DocumentRow, role: string, event: string, typeCode: string): Promise<void> {
    const ids = await this.users.listByRoleAtSite(tx, role, doc.siteId);
    await this.notifications.insertMany(tx, ids.map((userId) => ({ userId, documentId: doc.id, event, payload: { typeCode } })));
  }
}

function toState(doc: DocumentRow): state.DocumentState {
  return { status: doc.status, currentStep: doc.currentStep, creatorId: doc.creatorId, revision: doc.revision };
}
