import type pg from 'pg';
import type { Db } from '../db/pool.js';
import { conflict } from '../../shared/errors.js';
import { viewScopes, visibleSiteIds, type Principal } from '../../domain/authorization.js';
import { ALL_SITE_ROLES, ROLE } from '../../domain/roles.js';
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
      'SELECT id, step_no, role_code, resolver, action_kind, return_to, requires_signature FROM workflow_steps WHERE workflow_id = $1 ORDER BY step_no',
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

  private visibility(p: Principal, params: unknown[]): string {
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
    params.push(p.id);
    return `(${parts.join(' OR ')}) AND (d.status <> 'DRAFT' OR d.creator_id = $${params.length})`;
  }

  async list(db: Db, p: Principal, f: ListFilters, page: { limit: number; offset: number; totalCap: number }, mineOnly: boolean): Promise<{ items: ListItem[]; total: number; totalCapped: boolean }> {
    const params: unknown[] = [];
    const where: string[] = [];
    if (mineOnly) {
      params.push(p.id);
      where.push(`d.creator_id = $${params.length}`);
    } else {
      where.push(this.visibility(p, params));
    }
    if (f.status) {
      params.push(f.status);
      where.push(`d.status = $${params.length}`);
    }
    if (f.typeCode) {
      params.push(f.typeCode);
      where.push(`t.code = $${params.length}`);
    }
    if (f.activeSiteId) {
      params.push(f.activeSiteId);
      where.push(`d.site_id = $${params.length}`);
    }
    if (f.q) {
      params.push(containsPattern(f.q));
      where.push(`(d.number ILIKE $${params.length} OR d.summary ILIKE $${params.length})`);
    }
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

  /** Documents waiting on this user at their step, plus returns waiting for Accounts Admin to relay (spec 4.4, 6). */
  async inbox(db: Db, p: Principal, activeSiteId: string | undefined, page: { limit: number; offset: number; totalCap: number }): Promise<{ items: ListItem[]; total: number; totalCapped: boolean }> {
    const vis = visibleSiteIds(p);
    const allSites = vis === 'all';
    const isAdmin = p.roles.includes(ROLE.ACCOUNTS_ADMIN);
    const base: unknown[] = [p.id, p.roles, allSites ? [] : vis, allSites, isAdmin, activeSiteId ?? null, ALL_SITE_ROLES];
    // Delegations are rare: when this user is nobody's active delegate, run without the delegation
    // branch. The OR-ed EXISTS has to be evaluated for every pending row, which roughly tripled the
    // inbox cost in load tests. The pre-check is one indexed lookup and keeps the results identical.
    const hasDelegation = await db.query('SELECT EXISTS (SELECT 1 FROM delegations WHERE delegate_id = $1 AND starts_at <= now() AND ends_at > now()) AS has', [p.id]);
    const delegationBranch = hasDelegation.rows[0].has
      ? ` OR (d.status = 'IN_REVIEW' AND EXISTS (
               SELECT 1 FROM delegations del
               WHERE del.delegate_id = $1 AND del.starts_at <= now() AND del.ends_at > now()
                 AND (del.doc_type_ids IS NULL OR d.doc_type_id = ANY(del.doc_type_ids))
                 AND ws.role_code IN (SELECT ro.code FROM user_roles ur JOIN roles ro ON ro.id = ur.role_id WHERE ur.user_id = del.delegator_id)
                 AND (CASE WHEN ws.resolver = 'creator_department_manager' THEN dep.manager_user_id = del.delegator_id
                           ELSE (d.site_id IN (SELECT us2.site_id FROM user_sites us2 WHERE us2.user_id = del.delegator_id)
                                 OR EXISTS (SELECT 1 FROM user_roles ur3 JOIN roles ro3 ON ro3.id = ur3.role_id
                                            WHERE ur3.user_id = del.delegator_id AND ro3.code = ANY($7::text[]))) END)
                 AND NOT EXISTS (
                   SELECT 1 FROM step_instances si2
                   WHERE si2.document_id = d.id AND si2.revision = d.revision AND si2.decision = 'approved' AND si2.assignee_id = $1)))`
      : '';
    // A stage handed to one person is in that person's approvals and nobody else's, whether or not they
    // hold the stage's role. The join is on the open stage of the current revision, so a stage that has
    // already been decided never matches.
    const filtered = `FROM documents d
       LEFT JOIN workflow_steps ws ON ws.workflow_id = d.workflow_id AND ws.step_no = d.current_step
       LEFT JOIN departments dep ON dep.id = d.department_id
       LEFT JOIN step_instances open_si
         ON open_si.document_id = d.id AND open_si.revision = d.revision
        AND open_si.step_no = d.current_step AND open_si.decided_at IS NULL
       WHERE d.creator_id <> $1
           AND d.status IN ('IN_REVIEW', 'RETURNED_TO_ADMIN')
           AND ($6::uuid IS NULL OR d.site_id = $6)
           AND (
             (d.status = 'IN_REVIEW'
               AND (ws.role_code = ANY($2::text[]) OR open_si.assignee_id = $1)
               AND (open_si.assignee_id IS NULL OR open_si.assignee_id = $1)
               AND (CASE WHEN ws.resolver = 'creator_department_manager' THEN dep.manager_user_id = $1
                         ELSE ($4::boolean OR d.site_id = ANY($3::uuid[])) END)
               AND NOT EXISTS (
                 SELECT 1 FROM step_instances si
                 WHERE si.document_id = d.id AND si.revision = d.revision AND si.decision = 'approved' AND si.assignee_id = $1))
             OR (d.status = 'RETURNED_TO_ADMIN' AND $5::boolean AND ($4::boolean OR d.site_id = ANY($3::uuid[])))${delegationBranch}
           )`;
    // The delegation branch is the only user of $7 (ALL_SITE_ROLES), and PostgreSQL rejects bind
    // parameters the query text never references, so without the branch the tail shifts down one.
    const tailBase = hasDelegation.rows[0].has ? base : base.slice(0, 6);
    const limIdx = hasDelegation.rows[0].has ? 8 : 7;
    const counted = await db.query(`SELECT count(*)::int AS n FROM (SELECT 1 ${filtered} LIMIT $${limIdx}) c`, [...tailBase, page.totalCap]);
    const total: number = counted.rows[0].n;
    if (page.offset >= total) return { items: [], total, totalCapped: total >= page.totalCap };
    const ids = await db.query(`SELECT d.id ${filtered} ORDER BY d.updated_at ASC, d.id LIMIT $${limIdx} OFFSET $${limIdx + 1}`, [...tailBase, page.limit, page.offset]);
    const r = await db.query(
      `${LIST_SELECT.replace(', count(*) OVER ()::int AS total', '').replace(
        'SELECT d.id,',
        `SELECT EXISTS (
          SELECT 1 FROM delegations del2
          WHERE del2.delegate_id = $1 AND del2.starts_at <= now() AND del2.ends_at > now()
            AND (del2.doc_type_ids IS NULL OR d.doc_type_id = ANY(del2.doc_type_ids))
            AND ws.role_code IN (SELECT ro4.code FROM user_roles ur4 JOIN roles ro4 ON ro4.id = ur4.role_id WHERE ur4.user_id = del2.delegator_id)
        ) AS on_behalf, d.id,`,
      )} WHERE d.id = ANY($2::uuid[]) ORDER BY d.updated_at ASC, d.id`,
      [p.id, ids.rows.map((x) => x.id)],
    );
    return { items: r.rows.map(mapItem), total, totalCapped: total >= page.totalCap };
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
  };
}
