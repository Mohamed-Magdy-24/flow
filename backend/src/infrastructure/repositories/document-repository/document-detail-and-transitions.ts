import type { Db } from '../../db/pool.js';
import { deniedSiteIds, viewScopes, type Principal } from '../../../domain/authorization.js';
import { DocumentRepository } from './document-repository.js';
import { DOC_COLUMNS, mapDoc, LIST_SELECT } from './transition-writes-and-rows.js';
import type { DocumentTypeRow } from './transition-writes-and-rows.js';
import { mapItem } from './list-and-type-mapping.js';

export const __DocumentRepository_detail: DocumentRepository['detail'] = async function(this: DocumentRepository, db: Db, id: string) {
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
  };

export const __DocumentRepository_timeline: DocumentRepository['timeline'] = async function(this: DocumentRepository, db: Db, documentId: string) {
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
  };

export const __DocumentRepository_insertDraft: DocumentRepository['insertDraft'] = async function(this: DocumentRepository, db: Db, p: {
      type: DocumentTypeRow;
      siteId: string;
      departmentId: string | null;
      creatorId: string;
      amount: string | null;
      currency: string | null;
      summary: string;
      payload: {[key: string]: unknown};
      /** Set when an automation raises the paper; the unique column makes one paper per step. */
      automationStepId?: string | undefined; isDemo?: boolean | undefined;
    }) {
    const r = await db.query(
      `INSERT INTO documents (doc_type_id, workflow_id, site_id, department_id, creator_id, status, amount, currency, summary, payload, automation_step_id, is_demo)
       VALUES ($1, $2, $3, $4, $5, 'DRAFT', $6, $7, $8, $9, $10, $11)
       RETURNING ${DOC_COLUMNS.replaceAll('d.', '')}`,
      [p.type.id, p.type.workflowId, p.siteId, p.departmentId, p.creatorId, p.amount, p.currency, p.summary, JSON.stringify(p.payload), p.automationStepId ?? null, p.isDemo ?? false],
    );
    return mapDoc(r.rows[0]);
  };

export const __DocumentRepository_visibility: DocumentRepository['visibility'] = function(this: DocumentRepository, p: Principal, params: unknown[], holderIds: readonly string[] = []) {
    const parts: string[] = [];
    for (const scope of viewScopes(p)) {
      if (scope.kind === 'own') {
        params.push(p.id);
        parts.push(`d.creator_id = $${params.length}`);
      } else if (scope.kind === 'department') {
        params.push(scope.departmentIds);
        parts.push(`d.department_id = ANY($${params.length}::uuid[])`);
      } else if (scope.siteIds === 'all') {
        if (scope.excludedSiteIds?.length) {
          params.push(scope.excludedSiteIds);
          parts.push(`NOT (d.site_id = ANY($${params.length}::uuid[]))`);
        } else parts.push('TRUE');
      } else {
        params.push(scope.siteIds);
        parts.push(`d.site_id = ANY($${params.length}::uuid[])`);
      }
    }
    if (holderIds.length > 0) {
      params.push(holderIds);
      parts.push(`d.id = ANY($${params.length}::uuid[])`);
    }
    // Stage permission matrix (#41): while a paper stands at a stage, the
    // roles/people that stage names for view (edit implies view) may list and
    // open it. The denied-factory guard below still closes it.
    params.push(p.id);
    const matrixUser = params.length;
    params.push([...p.roles]);
    const matrixRoles = params.length;
    parts.push(
      `(d.status = 'IN_REVIEW' AND EXISTS (SELECT 1 FROM workflow_steps mws
         WHERE mws.workflow_id = d.workflow_id AND mws.step_no = d.current_step
           AND ($${matrixUser} = ANY(mws.view_user_ids) OR $${matrixUser} = ANY(mws.edit_user_ids)
             OR mws.view_role_codes && $${matrixRoles}::text[] OR mws.edit_role_codes && $${matrixRoles}::text[])))`,
    );
    params.push(p.id);
    const me = params.length;
    // A factory a deny decides against the account stays closed even through a
    // department scope; the creator still sees their own papers.
    const denied = deniedSiteIds(p);
    let deniedGuard = '';
    if (denied.length > 0) {
      params.push(denied);
      deniedGuard = ` AND (d.creator_id = $${me} OR NOT (d.site_id = ANY($${params.length}::uuid[])))`;
    }
    return `(${parts.join(' OR ')}) AND (d.status <> 'DRAFT' OR d.creator_id = $${me})${deniedGuard}`;
  };

export const __DocumentRepository_loadWorkflow: DocumentRepository['loadWorkflow'] = async function(this: DocumentRepository, db: Db, workflowId: string) {
    const w = await db.query('SELECT code, name, terminal_state FROM workflows WHERE id = $1', [workflowId]);
    const steps = await db.query(
      'SELECT id, step_no, role_code, assignee_user_id, resolver, action_kind, return_to, requires_signature, approval_quorum, view_role_codes, edit_role_codes, view_user_ids, edit_user_ids FROM workflow_steps WHERE workflow_id = $1 ORDER BY step_no',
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
        approvalQuorum: s.approval_quorum ?? 1,
        stagePermissions: {
          viewRoleCodes: (s.view_role_codes as string[] | null) ?? [],
          editRoleCodes: (s.edit_role_codes as string[] | null) ?? [],
          viewUserIds: (s.view_user_ids as string[] | null) ?? [],
          editUserIds: (s.edit_user_ids as string[] | null) ?? [],
        },
      })),
    };
  };

export const __DocumentRepository_inbox: DocumentRepository['inbox'] = async function(this: DocumentRepository, db: Db, p: Principal, activeSiteId: string | undefined, page: { limit: number; offset: number; totalCap: number }) {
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
  };

export const __DocumentRepository_issueNumber: DocumentRepository['issueNumber'] = async function(this: DocumentRepository, db: Db, type: DocumentTypeRow, siteId: string, siteCode: string, year: number) {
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
  };

export const __DocumentRepository_updateContent: DocumentRepository['updateContent'] = async function(this: DocumentRepository, db: Db, id: string, p: { amount: string | null; currency: string | null; summary: string; payload: {[key: string]: unknown} }) {
    await db.query(
      `UPDATE documents SET amount = $2, currency = $3, summary = $4, payload = $5, version = version + 1, updated_at = now()
       WHERE id = $1`,
      [id, p.amount, p.currency, p.summary, JSON.stringify(p.payload)],
    );
  };
