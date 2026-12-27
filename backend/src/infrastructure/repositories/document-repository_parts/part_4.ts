import type pg from 'pg';
import { type AttachmentSlot, type SignaturePlacement } from '../../../domain/paper-form.js';
import type { Db } from '../../db/pool.js';
import type { DocumentStatus, Transition } from '../../../domain/document-state.js';
import type { FormSchema } from '../../../domain/form-schema.js';
import { DocumentRepository } from './part_0.js';

const __proto_DocumentRepository_closeStepInstance: DocumentRepository['closeStepInstance'] = async function(this: DocumentRepository, db: Db, p: { documentId: string; stepNo: number; revision: number; assigneeId: string; decision: 'approved' | 'returned'; comment?: string | undefined; onBehalfOf?: string | null | undefined; branchSide?: 'true' | 'false' | null | undefined }) {
    const r = await db.query(
      `UPDATE step_instances SET assignee_id = $4, decision = $5, comment = $6, on_behalf_of = $7, received_at = COALESCE(received_at, now()), decided_at = now(), branch_side = $8
       WHERE document_id = $1 AND step_no = $2 AND revision = $3 AND decided_at IS NULL`,
      [p.documentId, p.stepNo, p.revision, p.assigneeId, p.decision, p.comment ?? null, p.onBehalfOf ?? null, p.branchSide ?? null],
    );
    return (r.rowCount ?? 0) > 0;
  };
try { DocumentRepository.prototype.closeStepInstance = __proto_DocumentRepository_closeStepInstance; } catch { queueMicrotask(() => { DocumentRepository.prototype.closeStepInstance = __proto_DocumentRepository_closeStepInstance; }); }

const __proto_DocumentRepository_applyTransition: DocumentRepository['applyTransition'] = async function(this: DocumentRepository, db: Db, id: string, t: Transition, opts: { returnedComment?: string | null; submittedAt?: boolean } = {}) {
    await db.query(
      `UPDATE documents SET status = $2, current_step = $3, revision = $4,
         returned_comment = CASE WHEN $5::boolean THEN $6 WHEN $2 = 'IN_REVIEW' AND $7::boolean THEN NULL ELSE returned_comment END,
         submitted_at = CASE WHEN $7::boolean THEN COALESCE(submitted_at, now()) ELSE submitted_at END,
         version = version + 1, updated_at = now()
       WHERE id = $1`,
      [id, t.status, t.currentStep, t.revision, opts.returnedComment !== undefined, opts.returnedComment ?? null, opts.submittedAt ?? false],
    );
  };
try { DocumentRepository.prototype.applyTransition = __proto_DocumentRepository_applyTransition; } catch { queueMicrotask(() => { DocumentRepository.prototype.applyTransition = __proto_DocumentRepository_applyTransition; }); }

const __proto_DocumentRepository_payment: DocumentRepository['payment'] = async function(this: DocumentRepository, db: Db, documentId: string) {
    const r = await db.query(
      `SELECT p.reference, p.note, p.paid_by, u.full_name AS paid_by_name, p.paid_at
       FROM document_payments p JOIN users u ON u.id = p.paid_by WHERE p.document_id = $1`,
      [documentId],
    );
    const row = r.rows[0];
    return row ? { reference: row.reference, note: row.note, paidBy: row.paid_by, paidByName: row.paid_by_name, paidAt: row.paid_at } : null;
  };
try { DocumentRepository.prototype.payment = __proto_DocumentRepository_payment; } catch { queueMicrotask(() => { DocumentRepository.prototype.payment = __proto_DocumentRepository_payment; }); }

const __proto_DocumentRepository_logHandover: DocumentRepository['logHandover'] = async function(this: DocumentRepository, db: Db, p: { documentId: string; stepNo: number | null; kind: string; actorId: string; reason?: string | undefined }) {
    await db.query(
      'INSERT INTO handover_log (document_id, step_no, kind, handed_over_by, reason) VALUES ($1, $2, $3, $4, $5)',
      [p.documentId, p.stepNo, p.kind, p.actorId, p.reason ?? null],
    );
  };
try { DocumentRepository.prototype.logHandover = __proto_DocumentRepository_logHandover; } catch { queueMicrotask(() => { DocumentRepository.prototype.logHandover = __proto_DocumentRepository_logHandover; }); }

const __proto_DocumentRepository_priorApproverIds: DocumentRepository['priorApproverIds'] = async function(this: DocumentRepository, db: Db, documentId: string, revision: number) {
    const r = await db.query(
      `SELECT DISTINCT assignee_id FROM step_instances
       WHERE document_id = $1 AND revision = $2 AND decision = 'approved' AND assignee_id IS NOT NULL`,
      [documentId, revision],
    );
    return r.rows.map((x) => x.assignee_id);
  };
try { DocumentRepository.prototype.priorApproverIds = __proto_DocumentRepository_priorApproverIds; } catch { queueMicrotask(() => { DocumentRepository.prototype.priorApproverIds = __proto_DocumentRepository_priorApproverIds; }); }

export interface DocumentTypeRow {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  numberingPrefix: string;
  workflowId: string;
  creatorRoles: string[];
  formSchema: FormSchema;
  minAttachments: number;
  /** Every approval of this type needs a signature, whatever the stage says. */
  requiresSignature: boolean;
  /** Whether someone who approved a stage may also record the payment of this type. */
  allowSelfPayment: boolean;
  /** The named attachment slots this type declares; a required one must carry a file before submit. */
  attachmentSlots: AttachmentSlot[];
  /** Where each signature prints on this type's form. */
  signaturePlacements: SignaturePlacement[];
}

export interface DocumentRow {
  id: string;
  docTypeId: string;
  workflowId: string;
  number: string | null;
  siteId: string;
  departmentId: string | null;
  creatorId: string;
  status: DocumentStatus;
  currentStep: number | null;
  amount: string | null;
  currency: string | null;
  summary: string;
  payload: Record<string, unknown>;
  version: number;
  revision: number;
  returnedComment: string | null;
}

export interface PaymentRow {
  reference: string;
  note: string | null;
  paidBy: string;
  paidByName: string;
  paidAt: Date;
}

export interface ListFilters {
  status?: string | undefined;
  typeCode?: string | undefined;
  q?: string | undefined;
  activeSiteId?: string | undefined;
  sort?: 'updated' | 'waiting' | undefined;
  /** Inclusive creation days, `YYYY-MM-DD`, read as whole UTC days. */
  createdFrom?: string | undefined;
  createdTo?: string | undefined;
  /** Inclusive decimal bounds; a paper with no amount matches neither. */
  amountMin?: string | undefined;
  amountMax?: string | undefined;
  currency?: string | undefined;
  creatorId?: string | undefined;
  /** Who holds the paper now (see the handler clause in `list`). */
  handlerId?: string | undefined;
  /** One factory named by the filter itself; wins over the active-factory header. */
  siteId?: string | undefined;
}

export const DOC_COLUMNS = `d.id, d.doc_type_id, d.workflow_id, d.number, d.site_id, d.department_id, d.creator_id, d.status,
  d.current_step, d.amount, d.currency, d.summary, d.payload, d.version, d.revision, d.returned_comment`;

export const mapDoc = (r: pg.QueryResultRow): DocumentRow => ({
  id: r.id,
  docTypeId: r.doc_type_id,
  workflowId: r.workflow_id,
  number: r.number,
  siteId: r.site_id,
  departmentId: r.department_id,
  creatorId: r.creator_id,
  status: r.status,
  currentStep: r.current_step,
  amount: r.amount,
  currency: r.currency,
  summary: r.summary,
  payload: r.payload,
  version: r.version,
  revision: r.revision,
  returnedComment: r.returned_comment,
});

export const LIST_SELECT = `SELECT d.id, d.number, d.site_id, d.doc_type_id, d.department_id, t.code AS type_code, t.name_en AS type_name_en, t.name_ar AS type_name_ar, d.summary, d.amount, d.currency, d.status, d.current_step,
    d.version, d.updated_at, s.code AS site_code, u.full_name AS creator_name, u.public_id AS creator_public_id, u.id AS creator_user_id, (u.avatar IS NOT NULL) AS creator_has_avatar,
    ws.role_code AS step_role,
    ws.sla_hours AS step_sla_hours,
    (SELECT si.assigned_at FROM step_instances si
      WHERE si.document_id = d.id AND si.revision = d.revision AND si.step_no = d.current_step
      ORDER BY si.assigned_at DESC LIMIT 1) AS step_assigned_at,
    (SELECT max(ws2.step_no) FROM workflow_steps ws2 WHERE ws2.workflow_id = d.workflow_id) AS step_total,
    dl.due_at AS deadline_due_at,
    count(*) OVER ()::int AS total
  FROM documents d
  JOIN document_types t ON t.id = d.doc_type_id
  JOIN sites s ON s.id = d.site_id
  JOIN users u ON u.id = d.creator_id
  LEFT JOIN workflow_steps ws ON ws.workflow_id = d.workflow_id AND ws.step_no = d.current_step
  LEFT JOIN LATERAL (
    SELECT dd.due_at FROM document_deadlines dd
    WHERE dd.document_id = d.id AND dd.closed_at IS NULL AND dd.revision = d.revision
    ORDER BY CASE dd.kind WHEN 'resubmit' THEN 0 ELSE 1 END
    LIMIT 1
  ) dl ON true`;
