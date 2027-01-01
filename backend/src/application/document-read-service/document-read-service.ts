import { __DocumentReadService_detail as __delegate_DocumentReadService_detail } from './document-detail.js';
import { __DocumentReadService_cycleGraph as __delegate_DocumentReadService_cycleGraph, __DocumentReadService_voucherData as __delegate_DocumentReadService_voucherData } from './cycle-graph-and-voucher.js';
import { forbidden, forbiddenBecause, invalid, notFound } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { canView, hasSiteAccess, type Principal } from '../../domain/authorization.js';
import * as state from '../../domain/document-state.js';
import { can, capabilityRefusal } from '../../domain/capabilities.js';
import { maySeeAmount } from '../../domain/rules/fields.js';
import { holdsPaperRight, PAPER_PERMISSION, paperRightDecision } from '../../domain/paper-permissions.js';
import { resolveStageHolders, stageGrant } from '../stage-holders.js';

import type { DocumentRow, DocumentTypeRow, ListFilters, ListItem } from '../../infrastructure/repositories/document-repository.js';
import { DocumentCore, type Page } from '../document-core.js';
import { canOpenDocument } from '../document-visibility.js';

export class DocumentReadService extends DocumentCore {
async listTypes(p: Principal): Promise<DocumentTypeRow[]> {
    const all = await this.docs.listTypes(this.pool);
    const out: DocumentTypeRow[] = [];
    for (const t of all) if (this.creatable(p, t)) out.push(t);
    return out;
  }
 maskNames<T extends { creatorUserId?: string; creatorName?: string; creatorPublicId?: string; creatorHasAvatar?: boolean }>(p: Principal, item: T): T {
    if (can(p, 'documents.viewCreator') || item.creatorUserId === p.id) return item;
    return { ...item, creatorName: '', creatorPublicId: '', creatorHasAvatar: false };
  }
 maskFields<T extends { id: string; siteId: string; docTypeId: string; departmentId: string | null; amount: string | null }>(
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
    if (f.activeSiteId && !hasSiteAccess(p, f.activeSiteId)) throw forbiddenBecause('no_location_access', 'No access to this factory');
    if (f.siteId && !hasSiteAccess(p, f.siteId)) throw forbiddenBecause('no_location_access', 'No access to this factory');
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
    if (activeSiteId && !hasSiteAccess(p, activeSiteId)) throw forbiddenBecause('no_location_access', 'No access to this factory');
    return this.docs.inbox(this.pool, p, activeSiteId, page).then((r) => ({ ...r, items: r.items.map((i) => this.maskFields(p, this.maskNames(p, i))) }));
  }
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
async voucher(p: Principal, id: string) {
    const data = await this.voucherData(p, id);
    const pdfFacts = { id: data.detail.id, siteId: data.detail.siteId, departmentId: data.detail.departmentId ?? null, documentTypeId: data.detail.docTypeId ?? '', status: data.detail.status, creatorId: data.detail.creatorId ?? '', amount: data.detail.amount === undefined ? null : Number(data.detail.amount), stepNo: data.detail.currentStep ?? null };
    if (!can(p, 'documents.exportPdf', data.detail.siteId, pdfFacts)) throw capabilityRefusal(p, 'documents.exportPdf', 'PDF export is not allowed for your account', data.detail.siteId);
    return data;
  }
async printSheet(p: Principal, id: string) {
    const data = await this.voucherData(p, id);
    if (!holdsPaperRight(p, PAPER_PERMISSION.print, data.detail.siteId)) {
      throw forbidden('Printing is not allowed for your account in this factory', paperRightDecision(p, PAPER_PERMISSION.print, data.detail.siteId).decidedBy?.code);
    }
    return data;
  }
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
 async subflowStepLabel(workflowId: string, stepNo: number): Promise<{ subflowTypeCode: string | null; subflowLabel: string | null }> {
    const r = await this.pool.query<{ label: string; config: {[key: string]: unknown} }>(
      "SELECT label, config FROM cycle_nodes WHERE workflow_id = $1 AND step_no = $2 AND kind = 'subflow'",
      [workflowId, stepNo],
    );
    const row = r.rows[0];
    const code = row?.config?.subflowTypeCode;
    return { subflowTypeCode: typeof code === 'string' ? code : null, subflowLabel: row?.label ?? null };
  }
 async pendingHolderNames(doc: DocumentRow, step: { id?: string | null; roleCode: string | null; resolver: string; assigneeUserId?: string | null }): Promise<{ holders: { id: string; name: string; hasAvatar: boolean; onBehalfOfName?: string }[]; openToOthers: boolean }> {
    const ctx = await this.stepContext(this.pool, doc);
    // The same function the route check and the decision use, so the panel cannot name a holder the
    // submit refuses, or refuse a stage the panel says is covered.
    // In a transaction so the tenant GUCs are pinned: resolveStageHolders reads sod_rules
    // and writes vacant_role_escalations, both RLS-guarded since migration 112.
    const resolved = await withTransaction(this.pool, (tx) => resolveStageHolders(tx, { users: this.users, delegations: this.delegations }, doc, step, ctx));
    const out: { id: string; name: string; hasAvatar: boolean; onBehalfOfName?: string }[] = [];
    // Blocker photo (#20): whether each holder has a photo, so clients show the
    // face (or initials) of the person the paper waits on, in one query.
    const photos = resolved.holders.length > 0
      ? new Map((await this.pool.query('SELECT id, avatar IS NOT NULL AS has_avatar FROM users WHERE id = ANY($1)', [resolved.holders.map((h) => h.id)])).rows.map((r) => [r.id as string, r.has_avatar as boolean]))
      : new Map<string, boolean>();
    for (const holder of resolved.holders) {
      const name = await this.users.fullName(this.pool, holder.id);
      if (!name) continue;
      const via = holder.delegatorId ? await this.users.fullName(this.pool, holder.delegatorId) : null;
      out.push({ id: holder.id, name, hasAvatar: photos.get(holder.id) ?? false, ...(via ? { onBehalfOfName: via } : {}) });
    }
    const granted = await stageGrant(this.pool, step.id);
    return { holders: out.sort((a, b) => a.name.localeCompare(b.name)), openToOthers: granted.personIds.length > 0 };
  }

  detail(p: Principal, id: string, bypassView?: boolean): Promise<{ fieldsLeftOut: string[]; payload: { [k: string]: unknown; }; fields: { key: string; labelKey: string; labelEn: string | null; labelAr: string | null; type: "number" | "text" | "longtext" | "date" | "select"; options: string[]; reference: boolean; }[]; references: { fieldKey: string; labelKey: string; labelEn: string | null; labelAr: string | null; value: string | null; writtenAt: string | null; connection: { code: string | null; nameEn: string | null; nameAr: string | null; } | null; push: { state: string; error: string | null; at: string; connection: { code: string | null; nameEn: string | null; nameAr: string | null; }; } | null; }[]; systemEvents: { kind: string; fieldKey: string | null; value: string | null; connectionCode: string | null; connectionNameEn: string | null; connectionNameAr: string | null; at: string; }[]; pendingHolders: { id: string; name: string; }[]; pendingHoldersOpen: boolean; progress: { stage: number; total: number; percent: number; daysLeft: number | null; overdue: boolean }; blocker: { stage: number; roleCode: string | null; holders: { id: string; name: string; hasAvatar?: boolean }[]; waitingHours: number | null; since: string | null } | null; quorum: { required: number; approved: number } | null; waitingReason: { reason: string; byName: string | null; at: string } | null; forecast: import("../../domain/paper-forecast.js").PaperForecast | null; where: { holders: { id: string; name: string; }[]; step: number; roleCode: string | null; since: string; hours: number; } | null; payment: import("../../infrastructure/repositories/document-repository.js").PaymentRow | null; deadline: { kind: import("../../domain/deadline.js").DeadlineKind; stepNo: number | null; dueAt: string; hoursLeft: number; overdue: boolean; } | null; minAttachments: number; attachmentSlots: import("../../domain/paper-form.js").AttachmentSlot[]; signaturePlacements: import("../../domain/paper-form.js").SignaturePlacement[]; onBehalfOfName: string | null; connections: { id: string; code: string; nameEn: string; nameAr: string; mine: boolean; ownerName: string | null; sharedByName: string | null; health: "unknown" | "healthy" | "unhealthy"; }[]; actions: { approve: boolean; receive: boolean; return: boolean; relay: boolean; edit: boolean; delete: boolean; forward: boolean; reassign: boolean; submit: boolean; withdraw: boolean; cancel: boolean; purchase: boolean; exportPdf: boolean; print: boolean; chat: boolean; waitingReason: boolean; pay: boolean; }; steps: {[key: string]: unknown}[] | { assignee_name: string | null; on_behalf_name: string | null; }[]; handover: {[key: string]: unknown}[] | { actor_name: string; reason: null; }[]; cycleGraph: { nodes: { state: import("../../domain/cycle-graph-state.js").CycleNodeState; id: string; kind: string; label: string; icon: string; posX: number; posY: number; ownerKind: string; ownerName: string | null; ownerRole: string | null; stepNo: number | null; condition: { field: string; op: string; } | null; requiresSignature: boolean; }[]; edges: { state: import("../../domain/cycle-graph-state.js").CycleEdgeState; from: string; to: string; branch: "true" | "false" | null; }[]; takenBranchByNode: { [nodeId: string]: import("../../domain/cycle-graph-state.js").CycleBranch }; }; workflowSteps: { subflowTypeCode?: string | null | undefined; subflowLabel?: string | null | undefined; assigneeName: string | null; id?: string | null; stepNo: number; roleCode: import("../../domain/roles.js").RoleCode | null; assigneeUserId?: string | null; resolver: import("../../domain/workflow.js").Resolver; actionKind: import("../../domain/workflow.js").ActionKind; returnTo: import("../../domain/workflow.js").ReturnTarget; requiresSignature: boolean; }[]; statuses: import("../../domain/document-statuses.js").StatusEntry[]; currentStatus: import("../../domain/document-statuses.js").StatusEntry | null; signatureRequired: boolean; signatureOnFile: boolean; amount?: string | null | undefined; creatorUserId: string; id: string; docTypeId: string; workflowId: string; number: string | null; siteId: string; departmentId: string | null; creatorId: string; status: state.DocumentStatus; currentStep: number | null; currency: string | null; summary: string; version: number; revision: number; returnedComment: string | null; typeCode: string; siteCode: string; siteNameEn: string; siteNameAr: string; departmentNameEn: string | null; departmentNameAr: string | null; creatorName: string; creatorPublicId: string; creatorHasAvatar: boolean; stepRole: string | null; createdAt: Date; }> { return __delegate_DocumentReadService_detail.call(this, p, id, bypassView); }
  cycleGraph(doc: DocumentRow, steps: readonly { stepNo: number; roleCode: string | null; assigneeUserId?: string | null; requiresSignature?: boolean }[], timelineSteps: {[key: string]: unknown}[], names: boolean): Promise<{ nodes: { state: import("../../domain/cycle-graph-state.js").CycleNodeState; id: string; kind: string; label: string; icon: string; posX: number; posY: number; ownerKind: string; ownerName: string | null; ownerRole: string | null; stepNo: number | null; condition: { field: string; op: string; } | null; requiresSignature: boolean; }[]; edges: { state: import("../../domain/cycle-graph-state.js").CycleEdgeState; from: string; to: string; branch: "true" | "false" | null; }[]; takenBranchByNode: { [nodeId: string]: import("../../domain/cycle-graph-state.js").CycleBranch }; }> { return __delegate_DocumentReadService_cycleGraph.call(this, doc, steps, timelineSteps, names); }
  voucherData(p: Principal, id: string): Promise<{ detail: { fieldsLeftOut: string[]; payload: { [k: string]: unknown; }; fields: { key: string; labelKey: string; labelEn: string | null; labelAr: string | null; type: "number" | "text" | "longtext" | "date" | "select"; options: string[]; reference: boolean; }[]; references: { fieldKey: string; labelKey: string; labelEn: string | null; labelAr: string | null; value: string | null; writtenAt: string | null; connection: { code: string | null; nameEn: string | null; nameAr: string | null; } | null; push: { state: string; error: string | null; at: string; connection: { code: string | null; nameEn: string | null; nameAr: string | null; }; } | null; }[]; systemEvents: { kind: string; fieldKey: string | null; value: string | null; connectionCode: string | null; connectionNameEn: string | null; connectionNameAr: string | null; at: string; }[]; pendingHolders: { id: string; name: string; }[]; pendingHoldersOpen: boolean; progress: { stage: number; total: number; percent: number; daysLeft: number | null; overdue: boolean }; blocker: { stage: number; roleCode: string | null; holders: { id: string; name: string; hasAvatar?: boolean }[]; waitingHours: number | null; since: string | null } | null; quorum: { required: number; approved: number } | null; waitingReason: { reason: string; byName: string | null; at: string } | null; forecast: import("../../domain/paper-forecast.js").PaperForecast | null; where: { holders: { id: string; name: string; }[]; step: number; roleCode: string | null; since: string; hours: number; } | null; payment: import("../../infrastructure/repositories/document-repository.js").PaymentRow | null; deadline: { kind: import("../../domain/deadline.js").DeadlineKind; stepNo: number | null; dueAt: string; hoursLeft: number; overdue: boolean; } | null; minAttachments: number; attachmentSlots: import("../../domain/paper-form.js").AttachmentSlot[]; signaturePlacements: import("../../domain/paper-form.js").SignaturePlacement[]; onBehalfOfName: string | null; connections: { id: string; code: string; nameEn: string; nameAr: string; mine: boolean; ownerName: string | null; sharedByName: string | null; health: "unknown" | "healthy" | "unhealthy"; }[]; actions: { approve: boolean; receive: boolean; return: boolean; relay: boolean; edit: boolean; delete: boolean; forward: boolean; reassign: boolean; submit: boolean; withdraw: boolean; cancel: boolean; purchase: boolean; exportPdf: boolean; print: boolean; chat: boolean; waitingReason: boolean; pay: boolean; }; steps: {[key: string]: unknown}[] | { assignee_name: string | null; on_behalf_name: string | null; }[]; handover: {[key: string]: unknown}[] | { actor_name: string; reason: null; }[]; cycleGraph: { nodes: { state: import("../../domain/cycle-graph-state.js").CycleNodeState; id: string; kind: string; label: string; icon: string; posX: number; posY: number; ownerKind: string; ownerName: string | null; ownerRole: string | null; stepNo: number | null; condition: { field: string; op: string; } | null; requiresSignature: boolean; }[]; edges: { state: import("../../domain/cycle-graph-state.js").CycleEdgeState; from: string; to: string; branch: "true" | "false" | null; }[]; takenBranchByNode: { [nodeId: string]: import("../../domain/cycle-graph-state.js").CycleBranch }; }; workflowSteps: { subflowTypeCode?: string | null | undefined; subflowLabel?: string | null | undefined; assigneeName: string | null; id?: string | null; stepNo: number; roleCode: import("../../domain/roles.js").RoleCode | null; assigneeUserId?: string | null; resolver: import("../../domain/workflow.js").Resolver; actionKind: import("../../domain/workflow.js").ActionKind; returnTo: import("../../domain/workflow.js").ReturnTarget; requiresSignature: boolean; }[]; statuses: import("../../domain/document-statuses.js").StatusEntry[]; currentStatus: import("../../domain/document-statuses.js").StatusEntry | null; signatureRequired: boolean; signatureOnFile: boolean; amount?: string | null | undefined; creatorUserId: string; id: string; docTypeId: string; workflowId: string; number: string | null; siteId: string; departmentId: string | null; creatorId: string; status: state.DocumentStatus; currentStep: number | null; currency: string | null; summary: string; version: number; revision: number; returnedComment: string | null; typeCode: string; siteCode: string; siteNameEn: string; siteNameAr: string; departmentNameEn: string | null; departmentNameAr: string | null; creatorName: string; creatorPublicId: string; creatorHasAvatar: boolean; stepRole: string | null; createdAt: Date; }; typeNameEn: string; typeNameAr: string; fields: { key: string; labelKey: string; labelEn: string | null; labelAr: string | null; type: "number" | "text" | "longtext" | "date" | "select"; options: string[]; }[]; signatures: { stepNo: number; revision: number; signerUserId: string; signerName: string; signerPublicId: string; signerRoleCode: string | null; dataUrl: string; }[]; signaturePlacements: import("../../domain/paper-form.js").SignaturePlacement[]; }> { return __delegate_DocumentReadService_voucherData.call(this, p, id); }
}

