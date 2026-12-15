import type pg from 'pg';
import { readAttachmentSlots, readSignaturePlacements, type AttachmentSlot, type SignaturePlacement } from '../../domain/paper-form.js';
import type { Db } from '../db/pool.js';
import { conflict } from '../../shared/errors.js';
import {
  canActOnBehalf,
  canRelay,
  stepAuthorityDecision,
  viewScopes,
  visibleSiteIds,
  type Principal,
  type StepContext,
} from '../../domain/authorization.js';
import { UserRepository } from './user-repository.js';
import type { DocumentStatus, Transition } from '../../domain/document-state.js';
import type { FormSchema } from '../../domain/form-schema.js';
import type { WorkflowDefinition } from '../../domain/workflow.js';
import { containsPattern } from '../db/like.js';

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

const DOC_COLUMNS = `d.id, d.doc_type_id, d.workflow_id, d.number, d.site_id, d.department_id, d.creator_id, d.status,
  d.current_step, d.amount, d.currency, d.summary, d.payload, d.version, d.revision, d.returned_comment`;

const mapDoc = (r: pg.QueryResultRow): DocumentRow => ({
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

const LIST_SELECT = `SELECT d.id, d.number, d.site_id, d.doc_type_id, d.department_id, t.code AS type_code, t.name_en AS type_name_en, t.name_ar AS type_name_ar, d.summary, d.amount, d.currency, d.status, d.current_step,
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

export interface ListItem {
  id: string;
  /** The paper's scope, so the reader's field rules can be read for this row. */
  siteId: string;
  docTypeId: string;
  departmentId: string | null;
  onBehalf?: boolean;
  number: string | null;
  typeCode: string;
  typeNameEn: string;
  typeNameAr: string;
  summary: string;
  amount: string | null;
  currency: string | null;
  status: DocumentStatus;
  currentStep: number | null;
  stepRole: string | null;
  stepTotal: number | null;
  stepSlaHours: number | null;
  stepAssignedAt: Date | null;
  /** The deadline the paper stands under now, when it has one. */
  deadlineDueAt: Date | null;
  version: number;
  updatedAt: Date;
  siteCode: string;
  creatorName: string;
  creatorPublicId: string;
  creatorUserId: string;
  creatorHasAvatar: boolean;
  /** The keys this reader was not given, by name, so a shorter row says what it left out. */
  fieldsLeftOut?: string[];
}

const mapItem = (r: pg.QueryResultRow): ListItem => ({
  id: r.id,
  siteId: r.site_id,
  docTypeId: r.doc_type_id,
  departmentId: r.department_id ?? null,
  onBehalf: r.on_behalf ?? false,
  number: r.number,
  typeCode: r.type_code,
  typeNameEn: r.type_name_en,
  typeNameAr: r.type_name_ar,
  summary: r.summary,
  amount: r.amount,
  currency: r.currency,
  status: r.status,
  currentStep: r.current_step,
  stepRole: r.step_role,
  stepTotal: r.step_total ?? null,
  stepSlaHours: r.step_sla_hours ?? null,
  stepAssignedAt: r.step_assigned_at ?? null,
  deadlineDueAt: r.deadline_due_at ?? null,
  version: r.version,
  updatedAt: r.updated_at,
  siteCode: r.site_code,
  creatorName: r.creator_name,
  creatorPublicId: r.creator_public_id,
  creatorUserId: r.creator_user_id,
  creatorHasAvatar: r.creator_has_avatar,
});

/** The names a document view needs, so a screen never has to invent a factory or a section. */
export interface DetailNames {
  typeCode: string;
  siteCode: string;
  siteNameEn: string;
  siteNameAr: string;
  departmentNameEn: string | null;
  departmentNameAr: string | null;
  creatorName: string;
  creatorPublicId: string;
  creatorHasAvatar: boolean;
  stepRole: string | null;
  createdAt: Date;
}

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

  async loadWorkflow(db: Db, workflowId: string): Promise<WorkflowDefinition> {
    const w = await db.query('SELECT code, name, terminal_state FROM workflows WHERE id = $1', [workflowId]);
    const steps = await db.query(
      'SELECT id, step_no, role_code, assignee_user_id, resolver, action_kind, return_to, requires_signature FROM workflow_steps WHERE workflow_id = $1 ORDER BY step_no',
      [workflowId],
    );
    return {
      code: w.rows[0].code,
      name: w.rows[0].name,
      terminalState: w.rows[0].terminal_state,
      steps: steps.rows.map((s) => ({
        id: s.id as string,
        stepNo: s.step_no,
        roleCode: s.role_code,
        assigneeUserId: s.assignee_user_id ?? null,
        resolver: s.resolver,
        actionKind: s.action_kind,
        returnTo: s.return_to,
        requiresSignature: s.requires_signature,
      })),
    };
  }

  async insertDraft(
    db: Db,
    p: {
      type: DocumentTypeRow;
      siteId: string;
      departmentId: string | null;
      creatorId: string;
      amount: string | null;
      currency: string | null;
      summary: string;
      payload: Record<string, unknown>;
      /** Set when an automation raises the paper; the unique column makes one paper per step. */
      automationStepId?: string | undefined;
    },
  ): Promise<DocumentRow> {
    const r = await db.query(
      `INSERT INTO documents (doc_type_id, workflow_id, site_id, department_id, creator_id, status, amount, currency, summary, payload, automation_step_id)
       VALUES ($1, $2, $3, $4, $5, 'DRAFT', $6, $7, $8, $9, $10)
       RETURNING ${DOC_COLUMNS.replaceAll('d.', '')}`,
      [p.type.id, p.type.workflowId, p.siteId, p.departmentId, p.creatorId, p.amount, p.currency, p.summary, JSON.stringify(p.payload), p.automationStepId ?? null],
    );
    return mapDoc(r.rows[0]);
  }

  async recordPayment(db: Db, documentId: string, reference: string, note: string | null, paidBy: string): Promise<boolean> {
    const r = await db.query(
      `INSERT INTO document_payments (document_id, reference, note, paid_by) VALUES ($1, $2, $3, $4) ON CONFLICT (document_id) DO NOTHING`,
      [documentId, reference, note, paidBy],
    );
    return r.rowCount === 1;
  }

  async payment(db: Db, documentId: string): Promise<PaymentRow | null> {
    const r = await db.query(
      `SELECT p.reference, p.note, p.paid_by, u.full_name AS paid_by_name, p.paid_at
       FROM document_payments p JOIN users u ON u.id = p.paid_by WHERE p.document_id = $1`,
      [documentId],
    );
    const row = r.rows[0];
    return row ? { reference: row.reference, note: row.note, paidBy: row.paid_by, paidByName: row.paid_by_name, paidAt: row.paid_at } : null;
  }

  async lock(db: Db, id: string): Promise<DocumentRow | null> {
    const r = await db.query(`SELECT ${DOC_COLUMNS} FROM documents d WHERE d.id = $1 FOR UPDATE`, [id]);
    return r.rows[0] ? mapDoc(r.rows[0]) : null;
  }

  async get(db: Db, id: string): Promise<DocumentRow | null> {
    const r = await db.query(`SELECT ${DOC_COLUMNS} FROM documents d WHERE d.id = $1`, [id]);
    return r.rows[0] ? mapDoc(r.rows[0]) : null;
  }

  async updateContent(
    db: Db,
    id: string,
    p: { amount: string | null; currency: string | null; summary: string; payload: Record<string, unknown> },
  ): Promise<void> {
    await db.query(
      `UPDATE documents SET amount = $2, currency = $3, summary = $4, payload = $5, version = version + 1, updated_at = now()
       WHERE id = $1`,
      [id, p.amount, p.currency, p.summary, JSON.stringify(p.payload)],
    );
  }

  async applyTransition(db: Db, id: string, t: Transition, opts: { returnedComment?: string | null; submittedAt?: boolean } = {}): Promise<void> {
    await db.query(
      `UPDATE documents SET status = $2, current_step = $3, revision = $4,
         returned_comment = CASE WHEN $5::boolean THEN $6 WHEN $2 = 'IN_REVIEW' AND $7::boolean THEN NULL ELSE returned_comment END,
         submitted_at = CASE WHEN $7::boolean THEN COALESCE(submitted_at, now()) ELSE submitted_at END,
         version = version + 1, updated_at = now()
       WHERE id = $1`,
      [id, t.status, t.currentStep, t.revision, opts.returnedComment !== undefined, opts.returnedComment ?? null, opts.submittedAt ?? false],
    );
  }

  async touch(db: Db, id: string): Promise<void> {
    await db.query('UPDATE documents SET version = version + 1, updated_at = now() WHERE id = $1', [id]);
  }

  async issueNumber(db: Db, type: DocumentTypeRow, siteId: string, siteCode: string, year: number): Promise<string> {
    const r = await db.query(
      `INSERT INTO numbering_counters (doc_type_id, year, site_id, last_value) VALUES ($1, $2, $3, 1)
       ON CONFLICT (doc_type_id, year, site_id) DO UPDATE SET last_value = numbering_counters.last_value + 1
       RETURNING last_value`,
      [type.id, year, siteId],
    );
    // Design 9.6: {TYPE}-{FACTORY}-{YYYY}-{NNNNN}. The counter row is one series per type, factory and year,
    // and it is incremented inside the submit transaction, so a rollback leaves no gap.
    const n = String(r.rows[0].last_value).padStart(5, '0');
    return `${type.code}-${siteCode}-${year}-${n}`;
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

  async priorApproverIds(db: Db, documentId: string, revision: number): Promise<string[]> {
    const r = await db.query(
      `SELECT DISTINCT assignee_id FROM step_instances
       WHERE document_id = $1 AND revision = $2 AND decision = 'approved' AND assignee_id IS NOT NULL`,
      [documentId, revision],
    );
    return r.rows.map((x) => x.assignee_id);
  }

  /** Opens the stage a paper just arrived at. A stage is open on a paper once (see migration 064). */
  async openStepInstance(db: Db, documentId: string, stepNo: number, revision: number): Promise<void> {
    try {
      await db.query('INSERT INTO step_instances (document_id, step_no, revision) VALUES ($1, $2, $3)', [documentId, stepNo, revision]);
    } catch (err) {
      if ((err as { code?: string }).code === '23505') throw conflict('This stage is already open on the paper');
      throw err;
    }
  }

  /** Records the decision on the stage that is open now. False means no open stage took it. */
  async closeStepInstance(
    db: Db,
    p: { documentId: string; stepNo: number; revision: number; assigneeId: string; decision: 'approved' | 'returned'; comment?: string | undefined; onBehalfOf?: string | null | undefined; branchSide?: 'true' | 'false' | null | undefined },
  ): Promise<boolean> {
    const r = await db.query(
      `UPDATE step_instances SET assignee_id = $4, decision = $5, comment = $6, on_behalf_of = $7, received_at = COALESCE(received_at, now()), decided_at = now(), branch_side = $8
       WHERE document_id = $1 AND step_no = $2 AND revision = $3 AND decided_at IS NULL`,
      [p.documentId, p.stepNo, p.revision, p.assigneeId, p.decision, p.comment ?? null, p.onBehalfOf ?? null, p.branchSide ?? null],
    );
    return (r.rowCount ?? 0) > 0;
  }

  async currentStepReceived(db: Db, documentId: string, stepNo: number, revision: number): Promise<boolean> {
    const r = await db.query(
      `SELECT received_at FROM step_instances WHERE document_id = $1 AND step_no = $2 AND revision = $3 AND decided_at IS NULL`,
      [documentId, stepNo, revision],
    );
    return r.rows[0]?.received_at != null;
  }

  /** Who the open stage of this paper was handed to, if anyone: null means the whole role holds it. */
  async openStepAssignee(db: Db, documentId: string, stepNo: number, revision: number): Promise<string | null> {
    const r = await db.query(
      `SELECT assignee_id FROM step_instances
        WHERE document_id = $1 AND step_no = $2 AND revision = $3 AND decided_at IS NULL`,
      [documentId, stepNo, revision],
    );
    return (r.rows[0]?.assignee_id as string | undefined) ?? null;
  }

  /** Hands the open stage to one person. False means there was no open stage to hand over. */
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

  async logHandover(
    db: Db,
    p: { documentId: string; stepNo: number | null; kind: string; actorId: string; reason?: string | undefined },
  ): Promise<void> {
    await db.query(
      'INSERT INTO handover_log (document_id, step_no, kind, handed_over_by, reason) VALUES ($1, $2, $3, $4, $5)',
      [p.documentId, p.stepNo, p.kind, p.actorId, p.reason ?? null],
    );
  }

  private visibility(p: Principal, params: unknown[], holderIds: readonly string[] = []): string {
    const parts: string[] = [];
    for (const scope of viewScopes(p)) {
      if (scope.kind === 'own') {
        params.push(p.id);
        parts.push(`d.creator_id = $${params.length}`);
      } else if (scope.kind === 'department') {
        params.push(scope.departmentIds);
        parts.push(`d.department_id = ANY($${params.length}::uuid[])`);
      } else if (scope.siteIds === 'all') {
        parts.push('TRUE');
      } else {
        params.push(scope.siteIds);
        parts.push(`d.site_id = ANY($${params.length}::uuid[])`);
      }
    }
    if (holderIds.length > 0) {
      params.push(holderIds);
      parts.push(`d.id = ANY($${params.length}::uuid[])`);
    }
    params.push(p.id);
    return `(${parts.join(' OR ')}) AND (d.status <> 'DRAFT' OR d.creator_id = $${params.length})`;
  }

  /**
   * "Held by this person now", read the way the inbox reads it: a draft or a returned paper is
   * with its writer, a paper returned to admin is with the accounts admins of its factory, and a
   * paper in review is with the open stage's assignee when the stage was handed to one person,
   * otherwise with whoever the stage resolves to — the creator's department manager, the stage
   * role's holders at the factory, a person or role granted the stage by rule, or an active
   * delegate of one of those. The creator never holds their own stage, and nobody who already
   * approved this revision holds it again. Conditional and deny rules are not read here: this
   * names the stage's candidates, the same set the inbox starts from.
   */
  private handlerClause(params: unknown[], handlerId: string): string {
    params.push(handlerId);
    const h = `$${params.length}`;
    // Role semantics come from the catalogue flags (migration 091), not role-code lists:
    // an all_sites role reaches every factory, and a top_approver stage is held from any
    // factory. Inactive roles count for neither.
    const atFactory = (user: string) =>
      `(EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = ${user} AND us.site_id = d.site_id)
        OR EXISTS (SELECT 1 FROM user_roles urx JOIN roles rx ON rx.id = urx.role_id WHERE urx.user_id = ${user} AND rx.all_sites AND rx.active))`;
    const topApproverStage =
      `EXISTS (SELECT 1 FROM roles rt WHERE rt.code = ws.role_code AND rt.top_approver AND rt.active)`;
    const holdsRole = (user: string, role: string) =>
      `EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ${user} AND r.code = ${role})`;
    return `(
      (d.status IN ('DRAFT', 'RETURNED') AND d.creator_id = ${h})
      OR (d.status = 'RETURNED_TO_ADMIN' AND ${holdsRole(h, `'accounts_admin'`)} AND ${atFactory(h)})
      OR (d.status = 'IN_REVIEW' AND d.creator_id <> ${h} AND EXISTS (
        SELECT 1 FROM workflow_steps ws
        LEFT JOIN departments dep ON dep.id = d.department_id
        LEFT JOIN step_instances open_si
          ON open_si.document_id = d.id AND open_si.revision = d.revision
         AND open_si.step_no = d.current_step AND open_si.decided_at IS NULL
        WHERE ws.workflow_id = d.workflow_id AND ws.step_no = d.current_step
          AND NOT EXISTS (
            SELECT 1 FROM step_instances done
            WHERE done.document_id = d.id AND done.revision = d.revision
              AND done.decision = 'approved' AND done.assignee_id = ${h})
          AND (
            open_si.assignee_id = ${h}
            OR (open_si.assignee_id IS NULL AND (
              (ws.resolver = 'creator_department_manager' AND dep.manager_user_id = ${h})
              OR (ws.resolver <> 'creator_department_manager' AND ${holdsRole(h, 'ws.role_code')}
                  AND (${topApproverStage} OR ${atFactory(h)}))
              OR EXISTS (
                SELECT 1 FROM access_rules ar
                WHERE ar.resource_step_id = ws.id AND ar.action = 'documents.approve' AND ar.effect = 'allow'
                  AND (ar.expires_at IS NULL OR ar.expires_at > now())
                  AND ((ar.subject_kind = 'person' AND ar.subject_user_id = ${h})
                    OR (ar.subject_kind = 'role' AND ar.subject_role_code IN (
                      SELECT r3.code FROM user_roles ur3 JOIN roles r3 ON r3.id = ur3.role_id WHERE ur3.user_id = ${h}))))
              OR EXISTS (
                SELECT 1 FROM delegations del
                WHERE del.delegate_id = ${h} AND del.starts_at <= now() AND del.ends_at > now()
                  AND (del.doc_type_ids IS NULL OR d.doc_type_id = ANY(del.doc_type_ids))
                  AND ((ws.resolver = 'creator_department_manager' AND dep.manager_user_id = del.delegator_id)
                    OR (ws.resolver <> 'creator_department_manager' AND ${holdsRole('del.delegator_id', 'ws.role_code')}
                        AND (${topApproverStage} OR ${atFactory('del.delegator_id')}))))
            ))
          )
      ))
    )`;
  }

  async list(db: Db, p: Principal, f: ListFilters, page: { limit: number; offset: number; totalCap: number }, mineOnly: boolean): Promise<{ items: ListItem[]; total: number; totalCapped: boolean }> {
    const params: unknown[] = [];
    const where: string[] = [];
    if (mineOnly) {
      params.push(p.id);
      where.push(`d.creator_id = $${params.length}`);
    } else {
      // Holding the current stage (or relaying a return) opens a paper, so it also lists it:
      // the same exact holder resolution the inbox uses, bounded by this list's own filters.
      const holderIds = !f.status || f.status === 'IN_REVIEW' || f.status === 'RETURNED_TO_ADMIN'
        ? (await this.holderRows(db, p, { activeSiteId: f.siteId ?? f.activeSiteId, typeCode: f.typeCode, q: f.q })).map((r) => r.id)
        : [];
      where.push(this.visibility(p, params, holderIds));
    }
    if (f.status) {
      params.push(f.status);
      where.push(`d.status = $${params.length}`);
    }
    if (f.typeCode) {
      params.push(f.typeCode);
      where.push(`t.code = $${params.length}`);
    }
    // A factory named by the filter itself wins over the active-factory header: a saved filter
    // shared from another factory must mean the same list for whoever applies it. Access to the
    // named factory is checked by the caller before this runs.
    const siteId = f.siteId ?? f.activeSiteId;
    if (siteId) {
      params.push(siteId);
      where.push(`d.site_id = $${params.length}`);
    }
    if (f.q) {
      params.push(containsPattern(f.q));
      where.push(`(d.number ILIKE $${params.length} OR d.summary ILIKE $${params.length})`);
    }
    if (f.createdFrom) {
      params.push(f.createdFrom);
      where.push(`d.created_at >= ($${params.length}::date)::timestamp AT TIME ZONE 'UTC'`);
    }
    if (f.createdTo) {
      params.push(f.createdTo);
      // The whole last day is inside the range, so the bound is the next UTC midnight.
      where.push(`d.created_at < (($${params.length}::date + 1))::timestamp AT TIME ZONE 'UTC'`);
    }
    if (f.amountMin) {
      params.push(f.amountMin);
      where.push(`d.amount >= $${params.length}::numeric`);
    }
    if (f.amountMax) {
      params.push(f.amountMax);
      where.push(`d.amount <= $${params.length}::numeric`);
    }
    if (f.currency) {
      params.push(f.currency);
      where.push(`d.currency = $${params.length}`);
    }
    if (f.creatorId) {
      params.push(f.creatorId);
      where.push(`d.creator_id = $${params.length}`);
    }
    if (f.handlerId) where.push(this.handlerClause(params, f.handlerId));
    const filtered = `FROM documents d JOIN document_types t ON t.id = d.doc_type_id WHERE ${where.join(' AND ')}`;
    if (f.sort === 'waiting') {
      // Ordered by a per-row lookup, so this path still reads every match.
      const r = await db.query(
        `${LIST_SELECT} WHERE ${where.join(' AND ')} ORDER BY step_assigned_at ASC NULLS LAST, d.updated_at ASC, d.id LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, page.limit, page.offset],
      );
      return { items: r.rows.map(mapItem), total: r.rows[0]?.total ?? 0, totalCapped: false };
    }
    // Find the page on the documents table alone, then load the display columns for those few rows. A total
    // taken with count(*) OVER () would force the joins and per-row lookups for every match first.
    const counted = await db.query(`SELECT count(*)::int AS n FROM (SELECT 1 ${filtered} LIMIT $${params.length + 1}) c`, [...params, page.totalCap]);
    const total: number = counted.rows[0].n;
    if (page.offset >= total) return { items: [], total, totalCapped: total >= page.totalCap };
    const ids = await db.query(`SELECT d.id ${filtered} ORDER BY d.updated_at DESC, d.id LIMIT $${params.length + 1} OFFSET $${params.length + 2}`, [...params, page.limit, page.offset]);
    const r = await db.query(
      `${LIST_SELECT.replace(', count(*) OVER ()::int AS total', '')} WHERE d.id = ANY($1::uuid[]) ORDER BY d.updated_at DESC, d.id`,
      [ids.rows.map((x) => x.id)],
    );
    return { items: r.rows.map(mapItem), total, totalCapped: total >= page.totalCap };
  }

  /**
   * Papers this account currently holds, relay returns included, in inbox order.
   *
   * SQL only finds candidates; who holds a stage is decided by stepAuthorityDecision /
   * canActOnBehalf / canRelay — the same predicates the approve endpoint, the detail screen
   * and resolveStageHolders use. The old inbox SQL answered that question itself (role +
   * factory only), so a person granted a stage by name in access_rules never saw the paper
   * in their queue, and a role holder refused by a deny rule or an amount condition saw a
   * paper they could not act on. Candidates are a superset built from the rules already
   * loaded on the principal (step / type / paper allow ids), the stage role, the assignee,
   * the department manager and active delegations, so the exact filter runs in memory over
   * one narrow query — no per-row lookups. Delegator principals are loaded once (a handful
   * at most), never per paper.
   */
  private async holderRows(
    db: Db,
    p: Principal,
    opts: { activeSiteId?: string | undefined; typeCode?: string | undefined; q?: string | undefined },
  ): Promise<{ id: string; onBehalf: boolean }[]> {
    const allowIds = (principal: Principal) => {
      const stepIds: string[] = [];
      const personStepIds: string[] = [];
      const typeIds: string[] = [];
      const paperIds: string[] = [];
      for (const r of principal.rules) {
        if (r.effect !== 'allow' || (r.action !== 'documents.approve' && r.action !== '*')) continue;
        if (r.resource.kind === 'step' && r.resource.stepId) {
          stepIds.push(r.resource.stepId);
          if (r.subject.kind === 'person') personStepIds.push(r.resource.stepId);
        } else if (r.resource.kind === 'documentType' && r.resource.documentTypeId) typeIds.push(r.resource.documentTypeId);
        else if (r.resource.kind === 'paper' && r.resource.paperId) paperIds.push(r.resource.paperId);
      }
      return { stepIds, personStepIds, typeIds, paperIds };
    };
    const mine = allowIds(p);
    const vis = visibleSiteIds(p);
    const allSites = vis === 'all';
    // Factories a manual factory.access allow opens count for holding too (hasSiteAccess),
    // even though visibleSiteIds does not name them.
    const siteIds = allSites ? [] : [...new Set([
      ...vis,
      ...p.rules
        .filter((r) => r.effect === 'allow' && r.action === 'factory.access' && r.resource.kind === 'factory' && r.resource.siteId)
        .map((r) => r.resource.siteId as string),
    ])];
    const relayPossible = p.rules.some((r) => r.effect === 'allow' && (r.action === 'documents.relay' || r.action === '*'));

    const delegationRows = (await db.query(
      'SELECT delegator_id, doc_type_ids FROM delegations WHERE delegate_id = $1 AND starts_at <= now() AND ends_at > now()',
      [p.id],
    )).rows as { delegator_id: string; doc_type_ids: string[] | null }[];
    const users = new UserRepository();
    const delegators = new Map<string, Principal>();
    await Promise.all(delegationRows.map(async ({ delegator_id }) => {
      const principal = await users.loadPrincipal(db, delegator_id);
      if (principal) delegators.set(delegator_id, principal);
    }));
    const delegatorAllow = [...delegators.values()].map(allowIds);
    const delegatorRoles = [...new Set([...delegators.values()].flatMap((d) => d.roles))];
    const delegatorIds = [...delegators.keys()];

    const params: unknown[] = [];
    const bind = (v: unknown) => { params.push(v); return `$${params.length}`; };
    const me = bind(p.id);
    const roles = bind([...p.roles]);
    const stepIds = bind(mine.stepIds);
    const personStepIds = bind(mine.personStepIds);
    const typeIds = bind(mine.typeIds);
    const paperIds = bind(mine.paperIds);
    const sites = bind(siteIds);
    const all = bind(allSites);
    // PostgreSQL rejects bind parameters the query text never references, so the delegation
    // arrays are only bound when a delegation branch will actually be emitted.
    const hasDelegation = delegatorIds.length > 0;
    const dRoles = hasDelegation ? bind(delegatorRoles) : '';
    const dStepIds = hasDelegation ? bind(delegatorAllow.flatMap((a) => a.stepIds)) : '';
    const dTypeIds = hasDelegation ? bind(delegatorAllow.flatMap((a) => a.typeIds)) : '';
    const dPaperIds = hasDelegation ? bind(delegatorAllow.flatMap((a) => a.paperIds)) : '';
    const dIds = hasDelegation ? bind(delegatorIds) : '';
    const priorIds = bind([p.id, ...delegatorIds]);
    const extra: string[] = [];
    if (opts.activeSiteId) extra.push(`d.site_id = ${bind(opts.activeSiteId)}`);
    if (opts.typeCode) extra.push(`t.code = ${bind(opts.typeCode)}`);
    if (opts.q) {
      const pattern = bind(containsPattern(opts.q));
      extra.push(`(d.number ILIKE ${pattern} OR d.summary ILIKE ${pattern})`);
    }
    const delegationCandidate = hasDelegation
      ? `OR ws.role_code = ANY(${dRoles}::text[]) OR ws.id = ANY(${dStepIds}::uuid[])
         OR d.doc_type_id = ANY(${dTypeIds}::uuid[]) OR d.id = ANY(${dPaperIds}::uuid[])
         OR open_si.assignee_id = ANY(${dIds}::uuid[]) OR dep.manager_user_id = ANY(${dIds}::uuid[])`
      : '';
    const candidates = await db.query(
      `SELECT d.id, d.doc_type_id, d.site_id, d.department_id, d.creator_id, d.status, d.current_step,
              d.amount, ws.id AS step_id, ws.role_code, ws.assignee_user_id, ws.resolver, dep.manager_user_id,
              open_si.assignee_id,
              COALESCE((SELECT array_agg(DISTINCT si.assignee_id) FROM step_instances si
                         WHERE si.document_id = d.id AND si.revision = d.revision
                           AND si.decision = 'approved' AND si.assignee_id = ANY(${priorIds}::uuid[])), '{}') AS prior_approver_ids
         FROM documents d
         JOIN document_types t ON t.id = d.doc_type_id
         LEFT JOIN workflow_steps ws ON ws.workflow_id = d.workflow_id AND ws.step_no = d.current_step
         LEFT JOIN departments dep ON dep.id = d.department_id
         LEFT JOIN step_instances open_si
           ON open_si.document_id = d.id AND open_si.revision = d.revision
          AND open_si.step_no = d.current_step AND open_si.decided_at IS NULL
        WHERE d.creator_id <> ${me}
          ${extra.length ? `AND ${extra.join(' AND ')}` : ''}
          AND (
            (d.status = 'IN_REVIEW' AND ws.id IS NOT NULL
             AND (ws.role_code = ANY(${roles}::text[]) OR ws.assignee_user_id = ${me} OR open_si.assignee_id = ${me}
                  OR dep.manager_user_id = ${me} OR ws.id = ANY(${stepIds}::uuid[])
                  OR d.doc_type_id = ANY(${typeIds}::uuid[]) OR d.id = ANY(${paperIds}::uuid[])
                  ${delegationCandidate})
             AND (${all}::boolean OR d.site_id = ANY(${sites}::uuid[])
                  OR ws.id = ANY(${personStepIds}::uuid[]) OR ws.assignee_user_id = ${me} OR d.id = ANY(${paperIds}::uuid[])
                  OR open_si.assignee_id = ${me} OR dep.manager_user_id = ${me}
                  ${hasDelegation ? `OR ws.role_code = ANY(${dRoles}::text[]) OR ws.id = ANY(${dStepIds}::uuid[])
                  OR d.doc_type_id = ANY(${dTypeIds}::uuid[]) OR d.id = ANY(${dPaperIds}::uuid[])
                  OR dep.manager_user_id = ANY(${dIds}::uuid[]) OR open_si.assignee_id = ANY(${dIds}::uuid[])` : ''}))
            OR (d.status = 'RETURNED_TO_ADMIN' AND ${bind(relayPossible)}::boolean
                AND (${all}::boolean OR d.site_id = ANY(${sites}::uuid[])))
          )
        ORDER BY d.updated_at ASC, d.id`,
      params,
    );

    const held: { id: string; onBehalf: boolean }[] = [];
    for (const row of candidates.rows) {
      if (row.status === 'RETURNED_TO_ADMIN') {
        if (canRelay(p, row.site_id)) held.push({ id: row.id, onBehalf: false });
        continue;
      }
      const step = { id: row.step_id as string, roleCode: row.role_code as string | null, assigneeUserId: (row.assignee_user_id as string | null) ?? null, resolver: row.resolver as string };
      const ctx: StepContext = {
        creatorId: row.creator_id,
        siteId: row.site_id,
        departmentManagerId: row.manager_user_id ?? null,
        priorApproverIds: row.prior_approver_ids ?? [],
        assigneeId: row.assignee_id ?? null,
        paper: {
          id: row.id,
          documentTypeId: row.doc_type_id,
          departmentId: row.department_id ?? null,
          status: row.status,
          amount: row.amount === null || row.amount === undefined ? null : Number(row.amount),
          stepNo: row.current_step ?? null,
        },
      };
      const direct = stepAuthorityDecision(p, step, ctx).allowed;
      const eligible = delegationRows
        .filter((d) => d.doc_type_ids === null || d.doc_type_ids.includes(row.doc_type_id))
        .map((d) => delegators.get(d.delegator_id))
        .filter((d): d is Principal => d !== undefined);
      const onBehalf = eligible.length > 0 && canActOnBehalf(p, eligible, step, ctx) !== null;
      if (direct || onBehalf) held.push({ id: row.id, onBehalf });
    }
    return held;
  }

  /** Documents waiting on this user at their step, plus returns waiting for Accounts Admin to relay (spec 4.4, 6). */
  async inbox(db: Db, p: Principal, activeSiteId: string | undefined, page: { limit: number; offset: number; totalCap: number }): Promise<{ items: ListItem[]; total: number; totalCapped: boolean }> {
    const held = await this.holderRows(db, p, { activeSiteId });
    const total = Math.min(held.length, page.totalCap);
    const slice = held.slice(page.offset, page.offset + page.limit);
    if (slice.length === 0) return { items: [], total, totalCapped: held.length >= page.totalCap };
    const onBehalf = new Map(slice.map((r) => [r.id, r.onBehalf]));
    const r = await db.query(
      `${LIST_SELECT.replace(', count(*) OVER ()::int AS total', '')} WHERE d.id = ANY($1::uuid[]) ORDER BY d.updated_at ASC, d.id`,
      [slice.map((x) => x.id)],
    );
    return {
      items: r.rows.map((row) => ({ ...mapItem(row), onBehalf: onBehalf.get(row.id) ?? false })),
      total,
      totalCapped: held.length >= page.totalCap,
    };
  }

  async timeline(db: Db, documentId: string): Promise<{
    steps: Record<string, unknown>[];
    handover: Record<string, unknown>[];
  }> {
    const steps = await db.query(
      `SELECT si.step_no, si.revision, si.decision, si.comment, si.assigned_at, si.received_at, si.decided_at, si.branch_side, u.full_name AS assignee_name,
              ou.full_name AS on_behalf_name,
              (sig.document_id IS NOT NULL) AS signed, sig.signed_at,
              COALESCE(sig.signer_name, u.full_name) AS signer_name, COALESCE(sig.signer_public_id, u.public_id) AS signer_public_id,
              sig.signer_role_code
       FROM step_instances si
       LEFT JOIN users u ON u.id = si.assignee_id
       LEFT JOIN users ou ON ou.id = si.on_behalf_of
       LEFT JOIN document_signatures sig ON sig.document_id = si.document_id AND sig.revision = si.revision AND sig.step_no = si.step_no
       WHERE si.document_id = $1 ORDER BY si.revision, si.step_no`,
      [documentId],
    );
    const handover = await db.query(
      `SELECT h.step_no, h.kind, h.handed_over_at, h.reason, u.full_name AS actor_name
       FROM handover_log h JOIN users u ON u.id = h.handed_over_by
       WHERE h.document_id = $1 ORDER BY h.handed_over_at, h.id`,
      [documentId],
    );
    return { steps: steps.rows, handover: handover.rows };
  }

  async detail(db: Db, id: string): Promise<(DocumentRow & DetailNames) | null> {
    const r = await db.query(
      `SELECT ${DOC_COLUMNS}, d.created_at, t.code AS type_code, s.code AS site_code, s.name_en AS site_name_en, s.name_ar AS site_name_ar,
              dep.name_en AS department_name_en, dep.name_ar AS department_name_ar,
              u.full_name AS creator_name, u.public_id AS creator_public_id, (u.avatar IS NOT NULL) AS creator_has_avatar, ws.role_code AS step_role
       FROM documents d
       JOIN document_types t ON t.id = d.doc_type_id
       JOIN sites s ON s.id = d.site_id
       LEFT JOIN departments dep ON dep.id = d.department_id
       JOIN users u ON u.id = d.creator_id
       LEFT JOIN workflow_steps ws ON ws.workflow_id = d.workflow_id AND ws.step_no = d.current_step
       WHERE d.id = $1`,
      [id],
    );
    const row = r.rows[0];
    return row
      ? {
          ...mapDoc(row),
          typeCode: row.type_code,
          siteCode: row.site_code,
          siteNameEn: row.site_name_en,
          siteNameAr: row.site_name_ar,
          departmentNameEn: row.department_name_en ?? null,
          departmentNameAr: row.department_name_ar ?? null,
          creatorName: row.creator_name,
          creatorPublicId: row.creator_public_id,
          creatorHasAvatar: row.creator_has_avatar,
          stepRole: row.step_role,
          createdAt: row.created_at,
        }
      : null;
  }
}

function mapType(r: pg.QueryResultRow): DocumentTypeRow {
  return {
    id: r.id,
    code: r.code,
    nameEn: r.name_en,
    nameAr: r.name_ar,
    numberingPrefix: r.numbering_prefix,
    workflowId: r.workflow_id,
    creatorRoles: r.creator_roles,
    formSchema: r.form_schema,
    minAttachments: r.min_attachments ?? 0,
    requiresSignature: r.requires_signature ?? false,
    allowSelfPayment: r.allow_self_payment ?? false,
    attachmentSlots: readAttachmentSlots(r.attachment_slots),
    signaturePlacements: readSignaturePlacements(r.signature_placements),
  };
}
