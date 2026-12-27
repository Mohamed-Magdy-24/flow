import { notFound } from '../../shared/errors.js';
import { canActOnBehalf, canActOnStep, canRelay, canView, hasSiteAccess, type Principal } from '../../domain/authorization.js';
import * as state from '../../domain/document-state.js';
import { namedStatus, statusCodeOf } from '../../domain/document-statuses.js';
import { labelKeyOf } from '../../domain/form-schema.js';
import { referenceFields } from '../../domain/reference-fields.js';
import { can } from '../../domain/capabilities.js';
import { fieldsLeftOut, maySeeAmount, visibleFieldKeys } from '../../domain/rules/fields.js';
import { holdsPaperRight, PAPER_PERMISSION } from '../../domain/paper-permissions.js';
import { hoursLeft, isOverdue } from '../../domain/deadline.js';
import { toState } from '../document-core.js';
import { DocumentReadService } from './part_0.js';
import { paperFactsOf } from './part_2.js';

const __proto_DocumentReadService_detail: DocumentReadService['detail'] = async function(this: DocumentReadService, p: Principal, id: string, bypassView = false) {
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
    const facts = paperFactsOf(doc);
    const mayAct = actionable && can(p, 'documents.approve', doc.siteId, facts);
    const relayable = doc.status === 'RETURNED_TO_ADMIN' && canRelay(p, doc.siteId);
    const shared = !bypassView && !canView(p, doc) && !actionable && !relayable ? (await this.pool.query('SELECT 1 FROM document_shares WHERE document_id = $1 AND user_id = $2', [id, p.id])).rows.length > 0 : false;
    if (!bypassView && !canView(p, doc) && !actionable && !relayable && !shared) throw notFound('Document not found');
    const timeline = await this.docs.timeline(this.pool, id);
    const payment = await this.docs.payment(this.pool, id);
    const docType = await this.typeById(this.pool, doc.docTypeId);
    const written = this.referenceValues ? await this.referenceValues.byField(id) : null;
    const lastPush = await this.pool.query(
      `SELECT c.state, c.error, c.created_at, i.code, i.name_en, i.name_ar
       FROM integration_calls c LEFT JOIN integrations i ON i.id = c.integration_id
       WHERE c.document_id = $1 AND c.event = 'paper.push' ORDER BY c.created_at DESC LIMIT 1`,
      [id],
    );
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
        push: value ? null : push,
      };
    });
    const systemEvents = this.referenceValues ? await this.referenceValues.events(id) : [];
    const statuses = (await this.statuses.forType(this.pool, doc.docTypeId)).map((entry) => namedStatus(entry, entry.code));
    const pending = step && doc.status === 'IN_REVIEW' ? await this.pendingHolderNames(doc, step) : { holders: [], openToOthers: false };
    const pendingHolders = pending.holders;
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
    let where: { step: number; roleCode: string | null; since: string; hours: number; holders: { id: string; name: string; onBehalfOfName?: string }[] } | null = null;
    if (can(p, 'tracking.view', undefined, paperFactsOf(doc)) && step && doc.status === 'IN_REVIEW') {
      const cur = timeline.steps.find((x) => x.step_no === step.stepNo && x.revision === doc.revision && x.decided_at === null) as { assigned_at?: Date } | undefined;
      const since = cur?.assigned_at ?? doc.createdAt;
      if (since) where = { step: step.stepNo, roleCode: step.roleCode, since: new Date(since).toISOString(), hours: Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 3_600_000)), holders: pendingHolders };
    }
    const names = can(p, 'documents.viewHandlers', undefined, paperFactsOf(doc));
    const hide = (v: string | null | undefined) => (names ? v ?? null : null);
    const masked = this.maskNames(p, { ...doc, creatorUserId: doc.creatorId });
    const scope = { siteId: doc.siteId, departmentId: doc.departmentId, documentTypeId: doc.docTypeId, paperId: doc.id, paper: paperFactsOf(doc) };
    const { amount: paperAmount, payload: paperPayload, ...visibleDoc } = masked;
    const schemaKeys = (docType.formSchema.fields ?? []).map((f) => f.key);
    const allKeys = [...new Set([...schemaKeys, ...Object.keys(paperPayload ?? {})])];
    const visibleFields = visibleFieldKeys(p, scope, allKeys);
    const payload = Object.fromEntries(Object.entries(paperPayload ?? {}).filter(([key]) => visibleFields.has(key)));
    const amountVisible = maySeeAmount(p, scope);
    const leftOut = fieldsLeftOut(p, scope, allKeys);
    const cycleGraph = await this.cycleGraph(doc, wf.steps, timeline.steps, names);
    return {
      ...visibleDoc,
      ...(amountVisible ? { amount: paperAmount } : {}),
      fieldsLeftOut: amountVisible ? leftOut : [...leftOut, 'amount'].sort(),
      payload,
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
      pendingHoldersOpen: pending.openToOthers,
      where: where && !names ? { ...where, holders: where.holders.map((h) => ({ id: h.id, name: '' })) } : where,
      payment,
      deadline,
      minAttachments: docType.minAttachments,
      attachmentSlots: docType.attachmentSlots,
      signaturePlacements: docType.signaturePlacements,
      onBehalfOfName,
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
        edit: state.canEdit(toState(doc), p.id) || (doc.status === 'IN_REVIEW' && doc.creatorId === p.id && can(p, 'documents.editAfterSubmit', doc.siteId, facts)),
        delete: doc.status === 'DRAFT' && doc.creatorId === p.id && can(p, 'documents.deleteDraft', doc.siteId, facts),
        forward: doc.status !== 'DRAFT' && can(p, 'documents.forward', doc.siteId, facts),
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
        ...(s.actionKind === 'subflow' ? await this.subflowStepLabel(doc.workflowId, s.stepNo) : {}),
      }))),
      statuses,
      currentStatus: statuses.find((x) => x.code === statusCodeOf(doc)) ?? null,
      signatureRequired: step ? this.signatureRequired(docType, step) : false,
      /** True when the account has its own signature on file, which an approval applies automatically. */
      signatureOnFile: step && doc.status === 'IN_REVIEW' ? await this.userSignatures.has(this.pool, p.id) : false,
    };
  };
try { DocumentReadService.prototype.detail = __proto_DocumentReadService_detail; } catch { queueMicrotask(() => { DocumentReadService.prototype.detail = __proto_DocumentReadService_detail; }); }
