import { __DocumentRepository_holderRows as __delegate_DocumentRepository_holderRows } from './holder-rows.js';
import { __DocumentRepository_list as __delegate_DocumentRepository_list, __DocumentRepository_handlerClause as __delegate_DocumentRepository_handlerClause } from './document-listing.js';
import { __DocumentRepository_detail as __delegate_DocumentRepository_detail, __DocumentRepository_timeline as __delegate_DocumentRepository_timeline, __DocumentRepository_visibility as __delegate_DocumentRepository_visibility, __DocumentRepository_loadWorkflow as __delegate_DocumentRepository_loadWorkflow, __DocumentRepository_inbox as __delegate_DocumentRepository_inbox, __DocumentRepository_issueNumber as __delegate_DocumentRepository_issueNumber, __DocumentRepository_updateContent as __delegate_DocumentRepository_updateContent } from './document-detail-and-transitions.js';
import { __DocumentRepository_insertDraft as __delegate_DocumentRepository_insertDraft } from './draft-insert.js';
import { __DocumentRepository_closeStepInstance as __delegate_DocumentRepository_closeStepInstance, __DocumentRepository_applyTransition as __delegate_DocumentRepository_applyTransition, __DocumentRepository_payment as __delegate_DocumentRepository_payment, __DocumentRepository_logHandover as __delegate_DocumentRepository_logHandover, __DocumentRepository_priorApproverIds as __delegate_DocumentRepository_priorApproverIds } from './transition-writes-and-rows.js';
import type { Db } from '../../db/pool.js';
import { conflict } from '../../../shared/errors.js';
import { type Principal } from '../../../domain/authorization.js';
import type { Transition } from '../../../domain/document-state.js';
import type { WorkflowDefinition } from '../../../domain/workflow.js';
import { DOC_COLUMNS, mapDoc } from './transition-writes-and-rows.js';
import type { DocumentTypeRow, DocumentRow, ListFilters, PaymentRow } from './transition-writes-and-rows.js';
import { mapType } from './list-and-type-mapping.js';
import type { ListItem, DetailNames } from './list-and-type-mapping.js';

export class DocumentRepository {
async listTypes(db: Db): Promise<DocumentTypeRow[]> {
    const r = await db.query('SELECT * FROM document_types WHERE enabled ORDER BY code');
    return r.rows.map(mapType);
  }
async grantedTypeIds(db: Db, userId: string): Promise<string[]> {
    const r = await db.query('SELECT doc_type_id FROM user_type_grants WHERE user_id = $1', [userId]);
    return r.rows.map((x) => x.doc_type_id as string);
  }
async findTypeById(db: Db, id: string): Promise<DocumentTypeRow | null> {
    const r = await db.query('SELECT * FROM document_types WHERE id = $1', [id]);
    return r.rows[0] ? mapType(r.rows[0]) : null;
  }
async findTypeByCode(db: Db, code: string): Promise<DocumentTypeRow | null> {
    const r = await db.query('SELECT * FROM document_types WHERE code = $1 AND enabled', [code]);
    return r.rows[0] ? mapType(r.rows[0]) : null;
  }
async recordPayment(db: Db, documentId: string, reference: string, note: string | null, paidBy: string): Promise<boolean> {
    const r = await db.query(
      `INSERT INTO document_payments (document_id, reference, note, paid_by) VALUES ($1, $2, $3, $4) ON CONFLICT (document_id) DO NOTHING`,
      [documentId, reference, note, paidBy],
    );
    return r.rowCount === 1;
  }
async lock(db: Db, id: string): Promise<DocumentRow | null> {
    const r = await db.query(`SELECT ${DOC_COLUMNS} FROM documents d WHERE d.id = $1 FOR UPDATE`, [id]);
    return r.rows[0] ? mapDoc(r.rows[0]) : null;
  }
async get(db: Db, id: string): Promise<DocumentRow | null> {
    const r = await db.query(`SELECT ${DOC_COLUMNS} FROM documents d WHERE d.id = $1`, [id]);
    return r.rows[0] ? mapDoc(r.rows[0]) : null;
  }
async touch(db: Db, id: string): Promise<void> {
    await db.query('UPDATE documents SET version = version + 1, updated_at = now() WHERE id = $1', [id]);
  }
async setNumber(db: Db, id: string, number: string): Promise<void> {
    await db.query('UPDATE documents SET number = $2 WHERE id = $1 AND number IS NULL', [id, number]);
  }
async siteCode(db: Db, siteId: string): Promise<string> {
    return (await db.query('SELECT code FROM sites WHERE id = $1', [siteId])).rows[0].code;
  }
async departmentManagerId(db: Db, departmentId: string | null): Promise<string | null> {
    if (!departmentId) return null;
    return (await db.query('SELECT manager_user_id FROM departments WHERE id = $1', [departmentId])).rows[0]?.manager_user_id ?? null;
  }
async openStepInstance(db: Db, documentId: string, stepNo: number, revision: number): Promise<void> {
    try {
      await db.query('INSERT INTO step_instances (document_id, step_no, revision) VALUES ($1, $2, $3)', [documentId, stepNo, revision]);
    } catch (err) {
      if ((err as { code?: string }).code === '23505') throw conflict('This stage is already open on the paper');
      throw err;
    }
  }
async currentStepReceived(db: Db, documentId: string, stepNo: number, revision: number): Promise<boolean> {
    const r = await db.query(
      `SELECT received_at FROM step_instances WHERE document_id = $1 AND step_no = $2 AND revision = $3 AND decided_at IS NULL`,
      [documentId, stepNo, revision],
    );
    return r.rows[0]?.received_at != null;
  }
async openStepAssignee(db: Db, documentId: string, stepNo: number, revision: number): Promise<string | null> {
    const r = await db.query(
      `SELECT assignee_id FROM step_instances
        WHERE document_id = $1 AND step_no = $2 AND revision = $3 AND decided_at IS NULL`,
      [documentId, stepNo, revision],
    );
    return (r.rows[0]?.assignee_id as string | undefined) ?? null;
  }
async setStepAssignee(db: Db, documentId: string, stepNo: number, revision: number, userId: string): Promise<boolean> {
    const r = await db.query(
      `UPDATE step_instances SET assignee_id = $4
        WHERE document_id = $1 AND step_no = $2 AND revision = $3 AND decided_at IS NULL`,
      [documentId, stepNo, revision, userId],
    );
    return (r.rowCount ?? 0) > 0;
  }
async markReceived(db: Db, documentId: string, stepNo: number, revision: number, userId: string): Promise<boolean> {
    const r = await db.query(
      `UPDATE step_instances SET assignee_id = $4, received_at = now()
       WHERE document_id = $1 AND step_no = $2 AND revision = $3 AND decided_at IS NULL AND received_at IS NULL`,
      [documentId, stepNo, revision, userId],
    );
    return (r.rowCount ?? 0) > 0;
  }

  holderRows(db: Db, p: Principal, opts: { activeSiteId?: string | undefined; typeCode?: string | undefined; q?: string | undefined }): Promise<{ id: string; onBehalf: boolean }[]> { return __delegate_DocumentRepository_holderRows.call(this, db, p, opts); }
  list(db: Db, p: Principal, f: ListFilters, page: { limit: number; offset: number; totalCap: number }, mineOnly: boolean): Promise<{ items: ListItem[]; total: number; totalCapped: boolean }> { return __delegate_DocumentRepository_list.call(this, db, p, f, page, mineOnly); }
  handlerClause(params: unknown[], handlerId: string): string { return __delegate_DocumentRepository_handlerClause.call(this, params, handlerId); }
  detail(db: Db, id: string): Promise<(DocumentRow & DetailNames) | null> { return __delegate_DocumentRepository_detail.call(this, db, id); }
  timeline(db: Db, documentId: string): Promise<{
    steps: {[key: string]: unknown}[];
    handover: {[key: string]: unknown}[];
  }> { return __delegate_DocumentRepository_timeline.call(this, db, documentId); }
  insertDraft(db: Db, p: {
      type: DocumentTypeRow;
      siteId: string;
      departmentId: string | null;
      creatorId: string;
      amount: string | null;
      currency: string | null;
      summary: string;
      payload: {[key: string]: unknown};
      /** Set when an automation raises the paper; the unique column makes one paper per step. */
      automationStepId?: string | undefined;
      isDemo?: boolean | undefined;
      custody?: boolean | undefined;
      custodyHolderId?: string | null | undefined;
    }): Promise<DocumentRow> { return __delegate_DocumentRepository_insertDraft.call(this, db, p); }
  visibility(p: Principal, params: unknown[], holderIds?: readonly string[]): string { return __delegate_DocumentRepository_visibility.call(this, p, params, holderIds); }
  loadWorkflow(db: Db, workflowId: string): Promise<WorkflowDefinition> { return __delegate_DocumentRepository_loadWorkflow.call(this, db, workflowId); }
  inbox(db: Db, p: Principal, activeSiteId: string | undefined, page: { limit: number; offset: number; totalCap: number }): Promise<{ items: ListItem[]; total: number; totalCapped: boolean }> { return __delegate_DocumentRepository_inbox.call(this, db, p, activeSiteId, page); }
  issueNumber(db: Db, type: DocumentTypeRow, siteId: string, siteCode: string, year: number): Promise<string> { return __delegate_DocumentRepository_issueNumber.call(this, db, type, siteId, siteCode, year); }
  updateContent(db: Db, id: string, p: { amount: string | null; currency: string | null; summary: string; payload: {[key: string]: unknown} }): Promise<void> { return __delegate_DocumentRepository_updateContent.call(this, db, id, p); }
  closeStepInstance(db: Db, p: { documentId: string; stepNo: number; revision: number; assigneeId: string; decision: 'approved' | 'returned'; comment?: string | undefined; onBehalfOf?: string | null | undefined; branchSide?: 'true' | 'false' | null | undefined }): Promise<boolean> { return __delegate_DocumentRepository_closeStepInstance.call(this, db, p); }
  applyTransition(db: Db, id: string, t: Transition, opts?: { returnedComment?: string | null; submittedAt?: boolean }): Promise<void> { return __delegate_DocumentRepository_applyTransition.call(this, db, id, t, opts); }
  payment(db: Db, documentId: string): Promise<PaymentRow | null> { return __delegate_DocumentRepository_payment.call(this, db, documentId); }
  logHandover(db: Db, p: { documentId: string; stepNo: number | null; kind: string; actorId: string; reason?: string | undefined }): Promise<void> { return __delegate_DocumentRepository_logHandover.call(this, db, p); }
  priorApproverIds(db: Db, documentId: string, revision: number): Promise<string[]> { return __delegate_DocumentRepository_priorApproverIds.call(this, db, documentId, revision); }
}

