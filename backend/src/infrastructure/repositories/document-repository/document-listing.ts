import { DocumentStatus } from '../../../domain/document-state.js';
import type { Db } from '../../db/pool.js';
import { type Principal } from '../../../domain/authorization.js';
import { containsPattern } from '../../db/like.js';
import { DocumentRepository } from './document-repository.js';
import { LIST_SELECT } from './transition-writes-and-rows.js';
import type { ListFilters } from './transition-writes-and-rows.js';
import { mapItem } from './list-and-type-mapping.js';

export const __DocumentRepository_list: DocumentRepository['list'] = async function(this: DocumentRepository, db: Db, p: Principal, f: ListFilters, page: { limit: number; offset: number; totalCap: number }, mineOnly: boolean) {
    const params: unknown[] = [];
    const where: string[] = [];
    if (mineOnly) {
      params.push(p.id);
      where.push(`d.creator_id = $${params.length}`);
    } else {
      // Holding the current stage (or relaying a return) opens a paper, so it also lists it:
      // the same exact holder resolution the inbox uses, bounded by this list's own filters.
      const holderIds = !f.status || f.status === DocumentStatus.InReview || f.status === DocumentStatus.ReturnedToAdmin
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
  };

export const __DocumentRepository_handlerClause: DocumentRepository['handlerClause'] = function(this: DocumentRepository, params: unknown[], handlerId: string) {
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
          AND NOT EXISTS (
            SELECT 1 FROM step_approvals sa
            WHERE sa.document_id = d.id AND sa.revision = d.revision AND sa.step_no = d.current_step
              AND (sa.approver_id = ${h} OR sa.authority_id = ${h}))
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
                WHERE del.delegate_id = ${h} AND del.accepted_at IS NOT NULL AND del.declined_at IS NULL AND del.starts_at <= now() AND del.ends_at > now()
                  AND (del.doc_type_ids IS NULL OR d.doc_type_id = ANY(del.doc_type_ids))
                  AND (del.document_id IS NULL OR del.document_id = d.id)
                  AND ((ws.resolver = 'creator_department_manager' AND dep.manager_user_id = del.delegator_id)
                    OR (ws.resolver <> 'creator_department_manager' AND ${holdsRole('del.delegator_id', 'ws.role_code')}
                        AND (${topApproverStage} OR ${atFactory('del.delegator_id')}))))
            ))
          )
      ))
    )`;
  };
