import { notFound } from '../../shared/errors.js';
import { canActOnBehalf, canActOnStep, canRelay, canView, deniedSiteIds, hasSiteAccess, type Principal } from '../../domain/authorization.js';
import * as state from '../../domain/document-state.js';
import { namedStatus, statusCodeOf } from '../../domain/document-statuses.js';
import { can } from '../../domain/capabilities.js';
import { fieldsLeftOut, maySeeAmount, visibleFieldKeys } from '../../domain/rules/fields.js';
import { holdsPaperRight, PAPER_PERMISSION } from '../../domain/paper-permissions.js';
import { EMPTY_STAGE_PERMISSIONS, stageMayView, stagePermissionsDto } from '../../domain/stage-permissions.js';
import { stageEditAllowed } from '../document-visibility.js';
import { paperProgress } from '../../domain/paper-progress.js';
import { quorumState } from '../quorum-state.js';
import { toState } from '../document-core.js';
import { DocumentReadService } from './document-read-service.js';
import { paperFactsOf } from './cycle-graph-and-voucher.js';
import { detailDeadlineOf, detailFieldsOf, detailPushOf, detailReferencesOf, detailWaitingAndForecast, maskedHolders } from './document-detail-sections.js';

export const __DocumentReadService_detail: DocumentReadService['detail'] = async function(this: DocumentReadService, p: Principal, id: string, bypassView = false) {
    const doc = await this.docs.detail(this.pool, id);
    if (!doc) throw notFound('Document not found');
    const wf = await this.docs.loadWorkflow(this.pool, doc.workflowId);
    const step = wf.steps.find((s) => s.stepNo === doc.currentStep) ?? null;
    let actionable = false;
    let couldHoldStep = false;
    let onBehalfOfName: string | null = null;
    if (step && doc.status === state.DocumentStatus.InReview) {
      const ctx = await this.stepContext(this.pool, doc);
      actionable = canActOnStep(p, step, ctx);
      couldHoldStep = actionable || canActOnStep(p, step, { ...ctx, assigneeId: null });
      if (!actionable) {
        const delegatorIds = await this.delegations.activeDelegatorIds(this.pool, p.id, doc.docTypeId, doc.id);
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
    const { quorum, alreadyVoted } = await quorumState(this.pool, { documentId: id, revision: doc.revision, status: doc.status, step, userId: p.id });
    const facts = paperFactsOf(doc);
    const mayAct = actionable && !alreadyVoted && can(p, 'documents.approve', doc.siteId, facts);
    const relayable = doc.status === state.DocumentStatus.ReturnedToAdmin && canRelay(p, doc.siteId);
    const shared = !bypassView && !canView(p, doc) && !actionable && !relayable && !deniedSiteIds(p).includes(doc.siteId) ? (await this.pool.query('SELECT 1 FROM document_shares WHERE document_id = $1 AND user_id = $2', [id, p.id])).rows.length > 0 : false;
    // Stage matrix (#41): named viewer/editor at the current stage.
    const stageMatrix = step?.stagePermissions ?? EMPTY_STAGE_PERMISSIONS;
    const stageViewer = step !== null && doc.status === state.DocumentStatus.InReview
      && stageMayView(p, stageMatrix) && hasSiteAccess(p, doc.siteId) && !deniedSiteIds(p).includes(doc.siteId);
    if (!bypassView && !canView(p, doc) && !actionable && !relayable && !shared && !stageViewer) throw notFound('Document not found');
    const stageEditor = step !== null && (await stageEditAllowed(this.pool, this.docs, p, doc, stageMatrix));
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
    const push = detailPushOf(lastPush.rows[0]);
    const references = detailReferencesOf(docType.formSchema, written, push);
    const systemEvents = this.referenceValues ? await this.referenceValues.events(id) : [];
    const statuses = (await this.statuses.forType(this.pool, doc.docTypeId)).map((entry) => namedStatus(entry, entry.code));
    const pending = step && doc.status === state.DocumentStatus.InReview ? await this.pendingHolderNames(doc, step) : { holders: [], openToOthers: false };
    const pendingHolders = pending.holders;
    const deadlineRow = await this.deadlines.current(this.pool, id);
    const now = new Date();
    const deadline = detailDeadlineOf(deadlineRow, now);
    let where: { step: number; roleCode: string | null; since: string; hours: number; holders: { id: string; name: string; hasAvatar: boolean; onBehalfOfName?: string }[] } | null = null;
    // When this stage was handed over: the blocker's waiting time (#20) is a fact
    // about the paper, so it is computed for every reader; `where` stays tracking-gated.
    let stageSince: string | null = null;
    let waitingHours: number | null = null;
    if (step && doc.status === state.DocumentStatus.InReview) {
      const cur = timeline.steps.find((x) => x.step_no === step.stepNo && x.revision === doc.revision && x.decided_at === null) as { assigned_at?: Date } | undefined;
      const since = cur?.assigned_at ?? doc.createdAt;
      if (since) {
        stageSince = new Date(since).toISOString();
        waitingHours = Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 3_600_000));
        if (can(p, 'tracking.view', undefined, paperFactsOf(doc))) {
          where = { step: step.stepNo, roleCode: step.roleCode, since: stageSince, hours: waitingHours, holders: pendingHolders };
        }
      }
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
    // Waiting reason (#22) and forecast (#21) while the paper stands at a stage.
    const { waitingReason, forecast } = step && doc.status === state.DocumentStatus.InReview
      ? await detailWaitingAndForecast(this.pool, {
          documentId: id, revision: doc.revision, stepNo: step.stepNo, workflowId: doc.workflowId,
          totalSteps: wf.steps.length, waitingHours, now, names,
        })
      : { waitingReason: null, forecast: null };
    return {
      ...visibleDoc,
      ...(amountVisible ? { amount: paperAmount } : {}),
      fieldsLeftOut: amountVisible ? leftOut : [...leftOut, 'amount'].sort(),
      payload,
      fields: detailFieldsOf(docType.formSchema, visibleFields),
      references,
      systemEvents,
      pendingHolders: maskedHolders(pendingHolders, names),
      pendingHoldersOpen: pending.openToOthers,
      // Progress (#19) and blocker (#20) on the paper itself: stage x/y with days
      // left, and the named, photographed holder(s) it waits on. Name/photo obey
      // the same viewHandlers masking as pendingHolders above.
      progress: paperProgress({ status: doc.status, currentStep: doc.currentStep, totalSteps: wf.steps.length, deadlineDueAt: deadlineRow?.dueAt ?? null, now }),
      blocker: step && doc.status === state.DocumentStatus.InReview
        ? {
            stage: step.stepNo,
            roleCode: step.roleCode,
            holders: maskedHolders(pendingHolders, names),
            waitingHours,
            since: stageSince,
          }
        : null,
      quorum,
      // The current stage's matrix and what it gives this account (#41), so
      // web and mobile show the same grant the server enforces.
      currentStagePermissions: step && doc.status === state.DocumentStatus.InReview ? stagePermissionsDto(stageMatrix) : null,
      myStageAccess: step && doc.status === state.DocumentStatus.InReview
        ? { view: stageViewer, edit: stageEditor } : null,
      waitingReason,
      forecast,
      where: where ? { ...where, holders: maskedHolders(where.holders, names) } : where,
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
        edit: state.canEdit(toState(doc), p.id) || (doc.status === state.DocumentStatus.InReview && doc.creatorId === p.id && can(p, 'documents.editAfterSubmit', doc.siteId, facts)) || stageEditor,
        delete: doc.status === state.DocumentStatus.Draft && doc.creatorId === p.id && can(p, 'documents.deleteDraft', doc.siteId, facts),
        forward: doc.status !== state.DocumentStatus.Draft && can(p, 'documents.forward', doc.siteId, facts),
        reassign: (couldHoldStep || can(p, 'approvals.reassign', doc.siteId, facts)) && canView(p, doc),
        submit: !doc.isDemo && state.canEdit(toState(doc), p.id),
        withdraw: state.canEdit(toState(doc), p.id),
        cancel: doc.status === state.DocumentStatus.InReview && can(p, 'documents.cancel', doc.siteId, facts) && hasSiteAccess(p, doc.siteId),
        purchase: doc.status === state.DocumentStatus.AtPurchasing && can(p, 'documents.purchase', doc.siteId, facts) && hasSiteAccess(p, doc.siteId),
        exportPdf: can(p, 'documents.exportPdf', doc.siteId, facts),
        print: holdsPaperRight(p, PAPER_PERMISSION.print, doc.siteId),
        chat: can(p, 'communication.chat', doc.siteId, facts),
        waitingReason: mayAct,
        pay:
          doc.status === state.DocumentStatus.Approved &&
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
      signatureOnFile: step && doc.status === state.DocumentStatus.InReview ? await this.userSignatures.has(this.pool, p.id) : false,
    };
  };
