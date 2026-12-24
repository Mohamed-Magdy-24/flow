import { forbidden, invalid, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import {
  canActOnBehalf,
  canActOnStep,
  canRelay,
  canView,
  hasSiteAccess,
  type Principal,
} from '../domain/authorization.js';
import * as state from '../domain/document-state.js';
import { namedStatus, statusCodeOf } from '../domain/document-statuses.js';
import { labelKeyOf } from '../domain/form-schema.js';
import { referenceFields } from '../domain/reference-fields.js';
import type { PaperFacts } from '../domain/rules/condition.js';
import { can, capabilityRefusal } from '../domain/capabilities.js';
import { fieldsLeftOut, maySeeAmount, visibleFieldKeys } from '../domain/rules/fields.js';
import { holdsPaperRight, PAPER_PERMISSION, paperRightDecision } from '../domain/paper-permissions.js';
import { resolveStageHolders, stageGrant } from './stage-holders.js';
import { hoursLeft, isOverdue } from '../domain/deadline.js';
import type {
  DocumentRow,
  DocumentTypeRow,
  ListFilters,
  ListItem,
} from '../infrastructure/repositories/document-repository.js';
import { DocumentCore, toState, type Page } from './document-core.js';
import { canOpenDocument } from './document-visibility.js';
import { cycleGraphState } from '../domain/cycle-graph-state.js';

/**
 * Document read models: type catalog, list/inbox views, the detail view with
 * its per-account actions, the printable voucher, and break-glass emergency
 * read. Also exposes currentStepHolderIds for reminders and escalation.
 */
/** The paper's own values, in the shape a rule's condition reads. */
const paperFactsOf = (doc: { id: string; siteId: string; departmentId: string | null; docTypeId: string; status: string; creatorId: string; amount?: string | null; currentStep?: number | null }): PaperFacts => ({
  id: doc.id,
  siteId: doc.siteId,
  departmentId: doc.departmentId,
  documentTypeId: doc.docTypeId,
  status: doc.status,
  creatorId: doc.creatorId,
  amount: doc.amount === null || doc.amount === undefined ? null : Number(doc.amount),
  stepNo: doc.currentStep ?? null,
});

export class DocumentReadService extends DocumentCore {
  async listTypes(p: Principal): Promise<DocumentTypeRow[]> {
    const all = await this.docs.listTypes(this.pool);
    const out: DocumentTypeRow[] = [];
    for (const t of all) if (this.creatable(p, t)) out.push(t);
    return out;
  }

  /** Hides the creator's and the handlers' names unless the account holds the matching capability (own documents stay named). */
  private maskNames<T extends { creatorUserId?: string; creatorName?: string; creatorPublicId?: string; creatorHasAvatar?: boolean }>(p: Principal, item: T): T {
    if (can(p, 'documents.viewCreator') || item.creatorUserId === p.id) return item;
    return { ...item, creatorName: '', creatorPublicId: '', creatorHasAvatar: false };
  }

  /** A list row carries no amount the reader may not see: the CSV export is built from these rows. */
  private maskFields<T extends { id: string; siteId: string; docTypeId: string; departmentId: string | null; amount: string | null }>(
    p: Principal,
    item: T,
  ): T & { fieldsLeftOut: string[] } {
    const scope = { siteId: item.siteId, departmentId: item.departmentId, documentTypeId: item.docTypeId, paperId: item.id };
    if (maySeeAmount(p, scope)) return { ...item, fieldsLeftOut: [] };
    const { amount: _hidden, ...rest } = item;
    // The row says the amount was withheld rather than looking like a paper that never had one.
    return { ...(rest as T), fieldsLeftOut: ['amount'] };
  }

  list(p: Principal, f: ListFilters, page: Page, mineOnly: boolean): Promise<{ items: ListItem[]; total: number; totalCapped: boolean }> {
    if (f.activeSiteId && !hasSiteAccess(p, f.activeSiteId)) throw forbidden('No access to this factory');
    if (f.siteId && !hasSiteAccess(p, f.siteId)) throw forbidden('No access to this factory');
    // A filter is a question about the papers it matches, so it may not ask about what the
    // reader may not see: filtering by another creator or handler would name them through the
    // results, and an amount range would read amounts the field rules withhold, one bound at a
    // time. Filtering by yourself asks nothing you do not already know.
    if (f.creatorId && f.creatorId !== p.id && !can(p, 'documents.viewCreator')) {
      throw forbidden('Filtering by creator is not allowed for your account');
    }
    if (f.handlerId && f.handlerId !== p.id && !can(p, 'documents.viewHandlers')) {
      throw forbidden('Filtering by current handler is not allowed for your account');
    }
    if (
      (f.amountMin || f.amountMax) &&
      p.rules.some((r) => r.effect === 'deny' && (r.action === 'documents.viewAmount' || (r.action === 'documents.viewField' && r.resource.name === 'amount')))
    ) {
      throw forbidden('Filtering by amount is not allowed for your account');
    }
    return this.docs.list(this.pool, p, f, page, mineOnly).then((r) => ({ ...r, items: r.items.map((i) => this.maskFields(p, this.maskNames(p, i))) }));
  }

  inbox(p: Principal, activeSiteId: string | undefined, page: Page): Promise<{ items: ListItem[]; total: number; totalCapped: boolean }> {
    // Per-account switch for the approval queue; default shows exactly what the roles show.
    if (!can(p, 'visibility.pipeline')) throw forbidden('The approval pipeline is disabled for this account');
    if (activeSiteId && !hasSiteAccess(p, activeSiteId)) throw forbidden('No access to this factory');
    return this.docs.inbox(this.pool, p, activeSiteId, page).then((r) => ({ ...r, items: r.items.map((i) => this.maskFields(p, this.maskNames(p, i))) }));
  }

  async detail(p: Principal, id: string, bypassView = false) {
    const doc = await this.docs.detail(this.pool, id);
    if (!doc) throw notFound('Document not found');
    const wf = await this.docs.loadWorkflow(this.pool, doc.workflowId);
    const step = wf.steps.find((s) => s.stepNo === doc.currentStep) ?? null;
    let actionable = false;
    let couldHoldStep = false;
    let onBehalfOfName: string | null = null;
    if (step && doc.status === 'IN_REVIEW') {
      const ctx = await this.stepContext(this.pool, doc);
      actionable = canActOnStep(p, step, ctx);
      // The same question with the hand-over set aside: whoever could hold this stage can hand it on,
      // so the control is offered to them even when the stage has been handed to someone else.
      couldHoldStep = actionable || canActOnStep(p, step, { ...ctx, assigneeId: null });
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
    const facts = paperFactsOf(doc);
    const mayAct = actionable && can(p, 'documents.approve', doc.siteId, facts);
    const relayable = doc.status === 'RETURNED_TO_ADMIN' && canRelay(p, doc.siteId);
    const shared = !bypassView && !canView(p, doc) && !actionable && !relayable ? (await this.pool.query('SELECT 1 FROM document_shares WHERE document_id = $1 AND user_id = $2', [id, p.id])).rows.length > 0 : false;
    if (!bypassView && !canView(p, doc) && !actionable && !relayable && !shared) throw notFound('Document not found');
    const timeline = await this.docs.timeline(this.pool, id);
    const payment = await this.docs.payment(this.pool, id);
    const docType = await this.typeById(this.pool, doc.docTypeId);
    // The codes a system outside Flow wrote, and the reference fields still waiting for one. A paper with no
    // code says so, and says whether it has been sent and is waiting or has not been sent at all.
    const written = this.referenceValues ? await this.referenceValues.byField(id) : null;
    const lastPush = await this.pool.query(
      `SELECT c.state, c.error, c.created_at, i.code, i.name_en, i.name_ar
       FROM integration_calls c LEFT JOIN integrations i ON i.id = c.integration_id
       WHERE c.document_id = $1 AND c.event = 'paper.push' ORDER BY c.created_at DESC LIMIT 1`,
      [id],
    );
    // The connection travels with the send, so a paper waiting on a code can say where it went.
    const push = lastPush.rows[0]
      ? {
          state: lastPush.rows[0].state as string,
          error: (lastPush.rows[0].error as string | null) ?? null,
          at: (lastPush.rows[0].created_at as Date).toISOString(),
          connection: {
            code: (lastPush.rows[0].code as string | null) ?? null,
            nameEn: (lastPush.rows[0].name_en as string | null) ?? null,
            nameAr: (lastPush.rows[0].name_ar as string | null) ?? null,
          },
        }
      : null;
    const references = referenceFields(docType.formSchema).map((f) => {
      const value = written?.get(f.key);
      return {
        fieldKey: f.key,
        labelKey: labelKeyOf(f),
        labelEn: f.labelEn ?? null,
        labelAr: f.labelAr ?? null,
        value: value?.value ?? null,
        writtenAt: value?.writtenAt ?? null,
        connection: value ? { code: value.connectionCode, nameEn: value.connectionNameEn, nameAr: value.connectionNameAr } : null,
        // What became of the push, so a paper can say it is waiting on a code rather than showing nothing.
        push: value ? null : push,
      };
    });
    const systemEvents = this.referenceValues ? await this.referenceValues.events(id) : [];
    // Every entry carries words, so the sheet, the PDF and the screen never print the bare code.
    const statuses = (await this.statuses.forType(this.pool, doc.docTypeId)).map((entry) => namedStatus(entry, entry.code));
    const pending = step && doc.status === 'IN_REVIEW' ? await this.pendingHolderNames(doc, step) : { holders: [], openToOthers: false };
    const pendingHolders = pending.holders;
    // The date the paper stands under: the return deadline while it is back with its writer, the stage deadline while it waits.
    const deadlineRow = await this.deadlines.current(this.pool, id);
    const now = new Date();
    const deadline = deadlineRow
      ? {
          kind: deadlineRow.kind,
          stepNo: deadlineRow.stepNo,
          dueAt: deadlineRow.dueAt.toISOString(),
          hoursLeft: hoursLeft(deadlineRow.dueAt, now),
          overdue: isOverdue(deadlineRow.dueAt, now),
        }
      : null;
    // "Where is it now": only for accounts holding the tracking capability.
    let where: { step: number; roleCode: string | null; since: string; hours: number; holders: { id: string; name: string; onBehalfOfName?: string }[] } | null = null;
    if (can(p, 'tracking.view', undefined, paperFactsOf(doc)) && step && doc.status === 'IN_REVIEW') {
      const cur = timeline.steps.find((x) => x.step_no === step.stepNo && x.revision === doc.revision && x.decided_at === null) as { assigned_at?: Date } | undefined;
      const since = cur?.assigned_at ?? doc.createdAt;
      if (since) where = { step: step.stepNo, roleCode: step.roleCode, since: new Date(since).toISOString(), hours: Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 3_600_000)), holders: pendingHolders };
    }
    const names = can(p, 'documents.viewHandlers', undefined, paperFactsOf(doc));
    const hide = (v: string | null | undefined) => (names ? v ?? null : null);
    const masked = this.maskNames(p, { ...doc, creatorUserId: doc.creatorId });
    // Field-level control: a field this account may not see is taken out of the payload, not blanked,
    // so it cannot be read from the response, the print sheet or anything built from this detail.
    // The paper travels with the question, so a field rule whose condition reads the amount, the
    // status, the stage or the writer can be decided instead of quietly never matching.
    const scope = { siteId: doc.siteId, departmentId: doc.departmentId, documentTypeId: doc.docTypeId, paperId: doc.id, paper: paperFactsOf(doc) };
    const { amount: paperAmount, payload: paperPayload, ...visibleDoc } = masked;
    const schemaKeys = (docType.formSchema.fields ?? []).map((f) => f.key);
    const allKeys = [...new Set([...schemaKeys, ...Object.keys(paperPayload ?? {})])];
    const visibleFields = visibleFieldKeys(p, scope, allKeys);
    const payload = Object.fromEntries(Object.entries(paperPayload ?? {}).filter(([key]) => visibleFields.has(key)));
    const amountVisible = maySeeAmount(p, scope);
    // The withheld keys by name, the same list an automation run records: the reader sees that a field
    // was left out instead of finding a paper that silently looks shorter than it is.
    const leftOut = fieldsLeftOut(p, scope, allKeys);
    const cycleGraph = await this.cycleGraph(doc, wf.steps, timeline.steps, names);
    return {
      ...visibleDoc,
      ...(amountVisible ? { amount: paperAmount } : {}),
      fieldsLeftOut: amountVisible ? leftOut : [...leftOut, 'amount'].sort(),
      payload,
      // The paper's own field labels travel with it, so a screen never has to guess a translation key.
      // A reference field is written by a system and read from its own table, so the field rules that hide a
      // form field from a reader do not hide a code the paper carries.
      fields: (docType.formSchema.fields ?? []).filter((f) => visibleFields.has(f.key) || f.reference === true).map((f) => ({
        key: f.key,
        labelKey: labelKeyOf(f),
        labelEn: f.labelEn ?? null,
        labelAr: f.labelAr ?? null,
        type: f.type,
        options: f.options ?? [],
        reference: f.reference === true,
      })),
      references,
      systemEvents,
      pendingHolders: names ? pendingHolders : pendingHolders.map((h) => ({ id: h.id, name: '' })),
      // True when the stage is open to someone a rule granted it to, so the screen can say so.
      pendingHoldersOpen: pending.openToOthers,
      where: where && !names ? { ...where, holders: where.holders.map((h) => ({ id: h.id, name: '' })) } : where,
      payment,
      deadline,
      minAttachments: docType.minAttachments,
      attachmentSlots: docType.attachmentSlots,
      signaturePlacements: docType.signaturePlacements,
      onBehalfOfName,
      // The connections this account could send the paper through: its own, and the ones shared with
      // it. Empty means no connection, so the screen offers no button at all rather than a dead one.
      connections: (this.integrations ? await this.integrations.sendable(p) : []).map((c) => ({
        id: c.id,
        code: c.code,
        nameEn: c.nameEn,
        nameAr: c.nameAr,
        mine: c.mine,
        ownerName: c.owner.name,
        sharedByName: c.sharedWithMe?.sharedBy.name ?? null,
        health: c.health,
      })),
      actions: {
        approve: mayAct,
        receive: mayAct && step !== null && step.actionKind === 'receive_and_approve' && !(await this.docs.currentStepReceived(this.pool, id, step.stepNo, doc.revision)),
        return: mayAct,
        relay: relayable,
        // Every one of these is a question about this paper, so the paper goes with it.
        edit: state.canEdit(toState(doc), p.id) || (doc.status === 'IN_REVIEW' && doc.creatorId === p.id && can(p, 'documents.editAfterSubmit', doc.siteId, facts)),
        delete: doc.status === 'DRAFT' && doc.creatorId === p.id && can(p, 'documents.deleteDraft', doc.siteId, facts),
        forward: doc.status !== 'DRAFT' && can(p, 'documents.forward', doc.siteId, facts),
        // Either ground moves a stage, so the control follows either: the stage this person could
        // hold, or the right to hand a stage on.
        reassign: (couldHoldStep || can(p, 'approvals.reassign', doc.siteId, facts)) && canView(p, doc),
        submit: state.canEdit(toState(doc), p.id),
        withdraw: state.canEdit(toState(doc), p.id),
        cancel: doc.status === 'IN_REVIEW' && can(p, 'documents.cancel', doc.siteId, facts) && hasSiteAccess(p, doc.siteId),
        purchase: doc.status === 'AT_PURCHASING' && can(p, 'documents.purchase', doc.siteId, facts) && hasSiteAccess(p, doc.siteId),
        exportPdf: can(p, 'documents.exportPdf', doc.siteId, facts),
        print: holdsPaperRight(p, PAPER_PERMISSION.print, doc.siteId),
        chat: can(p, 'communication.chat', doc.siteId, facts),
        pay:
          doc.status === 'APPROVED' &&
          ['CDV', 'PCV'].includes(docType.code) &&
          !payment &&
          (docType.allowSelfPayment || !(await this.docs.priorApproverIds(this.pool, id, doc.revision)).includes(p.id)) &&
          can(p, 'documents.pay', doc.siteId, facts) &&
          hasSiteAccess(p, doc.siteId),
      },
      steps: names ? timeline.steps : timeline.steps.map((x) => ({ ...x, assignee_name: hide(x.assignee_name as string | null), on_behalf_name: hide(x.on_behalf_name as string | null) })),
      handover: names ? timeline.handover : timeline.handover.map((x) => ({ ...x, actor_name: '', reason: null })),
      cycleGraph,
      workflowSteps: await Promise.all(wf.steps.map(async (s) => ({
        ...s,
        assigneeName: s.assigneeUserId ? await this.users.fullName(this.pool, s.assigneeUserId) : null,
        // A subflow stage names the paper type it invokes, so a screen can say what the paper
        // is waiting on instead of naming a holder it does not have.
        ...(s.actionKind === 'subflow' ? await this.subflowStepLabel(doc.workflowId, s.stepNo) : {}),
      }))),
      statuses,
      currentStatus: statuses.find((x) => x.code === statusCodeOf(doc)) ?? null,
      signatureRequired: step ? this.signatureRequired(docType, step) : false,
      /** True when the account has its own signature on file, which an approval applies automatically. */
      signatureOnFile: step && doc.status === 'IN_REVIEW' ? await this.userSignatures.has(this.pool, p.id) : false,
    };
  }

  /** The signature image an approver gave at one stage, for accounts that can open the document. */
  async signatureImage(p: Principal, id: string, stepNo: number, revision: number | null): Promise<{ mime: string; bytes: Buffer }> {
    const doc = await this.docs.detail(this.pool, id);
    if (!doc) throw notFound('Document not found');
    // Whoever may open the paper may see the marks on it -- the same rule detail() applies,
    // including a share and the person holding the current stage, not view scope alone.
    if (!canView(p, doc) && doc.creatorId !== p.id && !(await canOpenDocument(this.pool, this.docs, p, doc))) {
      throw notFound('Document not found');
    }
    const image = await this.signatures.image(this.pool, id, stepNo, revision ?? doc.revision);
    if (!image) throw notFound('No signature at that stage');
    return image;
  }

  /** Data for the printable voucher / PDF export (spec 8.4), with every signature given so far. */
  async voucher(p: Principal, id: string) {
    const data = await this.voucherData(p, id);
    const pdfFacts = { id: data.detail.id, siteId: data.detail.siteId, departmentId: data.detail.departmentId ?? null, documentTypeId: data.detail.docTypeId ?? '', status: data.detail.status, creatorId: data.detail.creatorId ?? '', amount: data.detail.amount === undefined ? null : Number(data.detail.amount), stepNo: data.detail.currentStep ?? null };
    if (!can(p, 'documents.exportPdf', data.detail.siteId, pdfFacts)) throw capabilityRefusal(p, 'documents.exportPdf', 'PDF export is not allowed for your account', data.detail.siteId);
    return data;
  }

  /**
   * The clean printable sheet (soft copy on screen, then a hard copy from the browser).
   * Allowed by the per-person papers.print right for the factory the paper belongs to.
   */
  async printSheet(p: Principal, id: string) {
    const data = await this.voucherData(p, id);
    if (!holdsPaperRight(p, PAPER_PERMISSION.print, data.detail.siteId)) {
      throw forbidden('Printing is not allowed for your account in this factory', paperRightDecision(p, PAPER_PERMISSION.print, data.detail.siteId).decidedBy?.code);
    }
    return data;
  }

  /** The paper as it reads on one sheet: the document, its type name and every signature given so far. */
  private async voucherData(p: Principal, id: string) {
    const detail = await this.detail(p, id);
    const type = await this.typeById(this.pool, detail.docTypeId);
    const signatures: { stepNo: number; revision: number; signerUserId: string; signerName: string; signerPublicId: string; signerRoleCode: string | null; dataUrl: string }[] = [];
    // The sheet and the PDF carry the current cycle's signatures. A mark from a revision that was
    // returned and resubmitted is history (the timeline keeps it), not a signature on this paper:
    // printing it beside the new one would put two marks, possibly two people's, at one anchor.
    for (const mark of (await this.signatures.marks(this.pool, id)).filter((m) => m.revision === detail.revision)) {
      const image = await this.signatures.image(this.pool, id, mark.stepNo, mark.revision);
      if (image) {
        signatures.push({
          stepNo: mark.stepNo,
          revision: mark.revision,
          signerUserId: mark.signerId,
          signerName: mark.signerName,
          signerPublicId: mark.signerPublicId,
          signerRoleCode: mark.signerRoleCode,
          dataUrl: `data:${image.mime};base64,${image.bytes.toString('base64')}`,
        });
      }
    }
    // The sheet prints the field labels the type was built with, never the stored keys, and only
    // the fields the reader may see.
    const visible = new Set(detail.fields.map((f) => f.key));
    const fields = (type.formSchema.fields ?? []).filter((f) => visible.has(f.key)).map((f) => ({
      key: f.key,
      labelKey: labelKeyOf(f),
      labelEn: f.labelEn ?? null,
      labelAr: f.labelAr ?? null,
      type: f.type,
      options: f.options ?? [],
    }));
    return { detail, typeNameEn: type.nameEn, typeNameAr: type.nameAr, fields, signatures, signaturePlacements: type.signaturePlacements };
  }

  /** Emergency read of any document: CFO only, reason required, logged and announced to the CFO and GM. */
  async breakGlass(p: Principal, id: string, reason: string) {
    if (!can(p, 'security.breakGlass')) throw forbidden('Break-glass access is not allowed for your account');
    if (reason.trim().length < 10) throw invalid('Give a reason of at least 10 characters', { reason: 'short' });
    const doc = await this.docs.detail(this.pool, id);
    if (!doc) throw notFound('Document not found');
    await withTransaction(this.pool, async (tx) => {
      await this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: id, action: 'break_glass', before: null, after: { reason: reason.trim() } });
      const top = await tx.query(`SELECT DISTINCT ur.user_id FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE r.top_approver AND r.active`);
      await this.notifications.insertMany(tx, top.rows.map((x) => ({ userId: x.user_id as string, documentId: id, event: 'break_glass', payload: { by: p.id, reason: reason.trim() } })));
    });
    return this.detail(p, id, true);
  }

  /**
   * The cycle canvas this paper is walking, with the paper's place on it: the saved nodes
   * and wires exactly as drawn (true/false sides included), each carrying the state the
   * paper leaves it in. Additive beside workflowSteps, which stays the ordered stage list.
   * A legacy cycle with no canvas cards gets the same picture synthesised from its stages,
   * so the graph never depends on which editor built the cycle. The condition's value is
   * routing configuration for managers, so only its field and operator travel; a named
   * holder's name follows the same masking as every other handler name on this detail.
   */
  private async cycleGraph(
    doc: DocumentRow,
    steps: readonly { stepNo: number; roleCode: string | null; assigneeUserId?: string | null; requiresSignature?: boolean }[],
    timelineSteps: Record<string, unknown>[],
    names: boolean,
  ) {
    const nodeRows = await this.pool.query(
      'SELECT cn.id, cn.kind, cn.label, cn.icon, cn.pos_x, cn.pos_y, cn.owner_kind, cn.owner_role, cn.step_no, cn.condition, u.full_name AS owner_name FROM cycle_nodes cn LEFT JOIN users u ON u.id = cn.owner_user_id WHERE cn.workflow_id = $1 ORDER BY cn.pos_x, cn.pos_y',
      [doc.workflowId],
    );
    const edgeRows = await this.pool.query('SELECT from_node, to_node, branch FROM cycle_edges WHERE workflow_id = $1', [doc.workflowId]);
    const signatureByStep = new Map(steps.map((s) => [s.stepNo, s.requiresSignature === true]));
    type GraphNode = {
      id: string; kind: string; label: string; icon: string; posX: number; posY: number;
      ownerKind: string; ownerName: string | null; ownerRole: string | null; stepNo: number | null;
      condition: { field: string; op: string } | null; requiresSignature: boolean;
    };
    let nodes: GraphNode[] = nodeRows.rows.map((n) => {
      const condition = n.condition as { field?: unknown; op?: unknown } | null;
      const person = n.owner_kind === 'account';
      return {
        id: n.id as string,
        kind: n.kind as string,
        label: person && !names ? 'canvas.personLabel' : (n.label as string),
        icon: n.icon as string,
        posX: Number(n.pos_x),
        posY: Number(n.pos_y),
        ownerKind: n.owner_kind as string,
        ownerName: names ? ((n.owner_name as string | null) ?? null) : null,
        ownerRole: (n.owner_role as string | null) ?? null,
        stepNo: (n.step_no as number | null) ?? null,
        condition: condition && typeof condition.field === 'string' && typeof condition.op === 'string' ? { field: condition.field, op: condition.op } : null,
        requiresSignature: n.step_no !== null && signatureByStep.get(n.step_no as number) === true,
      };
    });
    let edges = edgeRows.rows.map((e) => ({
      from: e.from_node as string,
      to: e.to_node as string,
      branch: (e.branch as 'true' | 'false' | null) ?? null,
    }));
    if (nodes.length === 0) {
      nodes = [
        { id: 'trigger', kind: 'trigger', label: 'canvas.triggerLabel', icon: 'send', posX: 40, posY: 40, ownerKind: 'none', ownerName: null, ownerRole: null, stepNo: null, condition: null, requiresSignature: false },
        ...[...steps].sort((a, b) => a.stepNo - b.stepNo).map((s, index) => ({
          id: `stage-${s.stepNo}`,
          kind: 'approval',
          label: s.roleCode ?? 'canvas.personLabel',
          icon: s.assigneeUserId ? 'user' : 'check',
          posX: 340 + (index % 3) * 320,
          posY: 40 + Math.floor(index / 3) * 160,
          ownerKind: s.assigneeUserId ? 'account' : 'role',
          ownerName: null,
          ownerRole: s.roleCode,
          stepNo: s.stepNo,
          condition: null,
          requiresSignature: s.requiresSignature === true,
        })),
      ];
    }
    if (edges.length === 0 && nodes.length > 1) {
      const ordered = [
        ...nodes.filter((n) => n.kind === 'trigger'),
        ...nodes.filter((n) => n.kind === 'approval').sort((a, b) => (a.stepNo ?? 999) - (b.stepNo ?? 999)),
      ];
      edges = ordered.slice(0, -1).map((n, i) => ({ from: n.id, to: ordered[i + 1]!.id, branch: null }));
    }
    const state = cycleGraphState({
      nodes,
      edges,
      status: doc.status,
      currentStep: doc.currentStep,
      revision: doc.revision,
      decisions: timelineSteps.map((x) => ({
        stepNo: x.step_no as number,
        revision: x.revision as number,
        decision: (x.decision as string | null) ?? null,
        decidedAt: (x.decided_at as Date | null) ?? null,
        branchSide: (x.branch_side as 'true' | 'false' | null) ?? null,
      })),
    });
    return {
      nodes: nodes.map((n) => ({ ...n, state: state.nodeStates[n.id] ?? 'upcoming' })),
      edges: edges.map((e, i) => ({ ...e, state: state.edgeStates[i] ?? 'upcoming' })),
      takenBranchByNode: state.takenBranchByNode,
    };
  }

  /**
   * Names of the people who can act on the current step now. Read from the same rules the route reads,
   * so the screen cannot say "held by Gamal" while the rules let someone else approve: the stage's rule
   * names the authority, and any person granted the stage is listed with it.
   */
  /** The paper type a subflow stage invokes and the node's own label, read from the canvas. */
  private async subflowStepLabel(workflowId: string, stepNo: number): Promise<{ subflowTypeCode: string | null; subflowLabel: string | null }> {
    const r = await this.pool.query<{ label: string; config: Record<string, unknown> }>(
      "SELECT label, config FROM cycle_nodes WHERE workflow_id = $1 AND step_no = $2 AND kind = 'subflow'",
      [workflowId, stepNo],
    );
    const row = r.rows[0];
    const code = row?.config?.subflowTypeCode;
    return { subflowTypeCode: typeof code === 'string' ? code : null, subflowLabel: row?.label ?? null };
  }

  private async pendingHolderNames(doc: DocumentRow, step: { id?: string | null; roleCode: string | null; resolver: string; assigneeUserId?: string | null }): Promise<{ holders: { id: string; name: string; onBehalfOfName?: string }[]; openToOthers: boolean }> {
    const ctx = await this.stepContext(this.pool, doc);
    // The same function the route check and the decision use, so the panel cannot name a holder the
    // submit refuses, or refuse a stage the panel says is covered.
    const resolved = await resolveStageHolders(this.pool, { users: this.users, delegations: this.delegations }, doc, step, ctx);
    const out: { id: string; name: string; onBehalfOfName?: string }[] = [];
    for (const holder of resolved.holders) {
      const name = await this.users.fullName(this.pool, holder.id);
      if (!name) continue;
      const via = holder.delegatorId ? await this.users.fullName(this.pool, holder.delegatorId) : null;
      out.push({ id: holder.id, name, ...(via ? { onBehalfOfName: via } : {}) });
    }
    const granted = await stageGrant(this.pool, step.id);
    return { holders: out.sort((a, b) => a.name.localeCompare(b.name)), openToOthers: granted.personIds.length > 0 };
  }

}
