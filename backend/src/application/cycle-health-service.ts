import type pg from 'pg';
import { NO_MATCH_ID } from '../shared/constants.js';
import { forbidden, forbiddenBecause } from '../shared/errors.js';
import {
  hasAnyRole,
  hasRole,
  resolveScopeSiteIds,
  scopeAllowsSite,
  siteScope,
  type Principal,
} from '../domain/authorization.js';
import { ROLE } from '../domain/roles.js';
import { can } from '../domain/capabilities.js';
import { cycleHealth, type CycleStageHealthInput } from '../domain/cycle-health.js';

export interface CycleHealthRow {
  workflowId: string;
  code: string;
  name: string;
  typeCode: string | null;
  typeNameEn: string | null;
  typeNameAr: string | null;
  submitted: number;
  pending: number;
  decided: number;
  score: number | null;
  returnRate: { submitted: number; returned: number; rate: number | null };
  avgStageHours: number | null;
  blockingStage: {
    stepNo: number;
    roleCode: string | null;
    assigneeName: string | null;
    pending: number;
    oldestPendingHours: number | null;
  } | null;
  stages: (CycleStageHealthInput & { returnRate: number | null })[];
}

/**
 * Per-cycle health (#46): return rate, average stage time, the blocking stage
 * and a score, per cycle, from real papers in the caller's dashboard scope —
 * the same capability and factory/department scope as the dashboards summary,
 * so health never aggregates a factory the summary would refuse. Papers
 * submitted in the window count, and papers still waiting always count, so a
 * long-stuck paper cannot age out of its own health view.
 */
export class CycleHealthService {
  constructor(private readonly pool: pg.Pool) {}

  async list(p: Principal, siteId: string | undefined, months: number): Promise<{ items: CycleHealthRow[]; months: number }> {
    if (!can(p, 'reports.dashboards') || !can(p, 'reports.view.summary')) throw forbidden('No access to dashboards');
    const scope = siteScope(p);
    if (siteId && !scopeAllowsSite(scope, siteId)) throw forbiddenBecause('no_location_access', 'No access to this location');
    const deptIds =
      hasRole(p, ROLE.DEPT_MANAGER) && !hasAnyRole(p, [ROLE.FACTORY_MANAGER]) && scope.kind === 'sites'
        ? p.managedDepartmentIds
        : null;
    const siteIds =
      scope.kind === 'allExcept' ? await resolveScopeSiteIds(this.pool, scope) : scope.kind === 'sites' ? scope.ids : null;

    const params: unknown[] = [];
    const where: string[] = ["d.status <> 'DRAFT'"];
    if (siteId) {
      params.push(siteId);
      where.push(`d.site_id = $${params.length}`);
    } else if (siteIds) {
      params.push(siteIds);
      where.push(`d.site_id = ANY($${params.length})`);
    }
    if (deptIds) {
      params.push(deptIds.length ? deptIds : [NO_MATCH_ID]);
      where.push(`d.department_id = ANY($${params.length})`);
    }
    params.push(String(months));
    const window = params.length;
    const inWindow = `(d.submitted_at >= now() - ($${window} || ' months')::interval OR d.status = 'IN_REVIEW')`;
    const cond = [...where, inWindow].join(' AND ');

    const [cycles, stages] = await Promise.all([
      this.pool.query(
        `SELECT w.id AS workflow_id, w.code, w.name,
                min(t.code) AS type_code, min(t.name_en) AS type_name_en, min(t.name_ar) AS type_name_ar,
                count(d.id) FILTER (WHERE d.submitted_at IS NOT NULL)::int AS submitted,
                count(d.id) FILTER (WHERE d.status IN ('RETURNED', 'RETURNED_TO_ADMIN') OR d.revision > 1)::int AS returned_papers,
                count(d.id) FILTER (WHERE d.status = 'IN_REVIEW')::int AS pending
         FROM workflows w
         LEFT JOIN document_types t ON t.workflow_id = w.id
         LEFT JOIN documents d ON d.workflow_id = w.id AND ${cond}
         GROUP BY w.id, w.code, w.name
         HAVING count(d.id) > 0 OR bool_or(t.id IS NOT NULL)
         ORDER BY w.code`,
        params,
      ),
      this.pool.query(
        `SELECT ws.workflow_id, ws.step_no, ws.role_code, au.full_name AS assignee_name,
                count(si.id) FILTER (WHERE si.decided_at IS NOT NULL
                  AND si.decided_at >= now() - ($${window} || ' months')::interval)::int AS decided,
                count(si.id) FILTER (WHERE si.decision = 'returned'
                  AND si.decided_at >= now() - ($${window} || ' months')::interval)::int AS returned,
                round((avg(EXTRACT(EPOCH FROM (si.decided_at - si.assigned_at)) / 3600)
                  FILTER (WHERE si.decided_at IS NOT NULL AND si.assigned_at IS NOT NULL
                    AND si.decided_at >= now() - ($${window} || ' months')::interval))::numeric, 1)::float AS avg_hours,
                (SELECT count(*)::int FROM documents pd
                  WHERE pd.workflow_id = ws.workflow_id AND pd.current_step = ws.step_no
                    AND pd.status = 'IN_REVIEW' AND ${where.join(' AND ').replaceAll('d.', 'pd.')}) AS pending,
                (SELECT round((EXTRACT(EPOCH FROM (now() - min(osi.assigned_at))) / 3600)::numeric, 1)::float
                   FROM step_instances osi JOIN documents pd ON pd.id = osi.document_id
                  WHERE pd.workflow_id = ws.workflow_id AND pd.current_step = ws.step_no
                    AND pd.status = 'IN_REVIEW' AND osi.step_no = ws.step_no
                    AND osi.revision = pd.revision AND osi.decided_at IS NULL
                    AND ${where.join(' AND ').replaceAll('d.', 'pd.')}) AS oldest_pending_hours
         FROM workflow_steps ws
         LEFT JOIN users au ON au.id = ws.assignee_user_id
         LEFT JOIN documents d ON d.workflow_id = ws.workflow_id AND ${cond}
         LEFT JOIN step_instances si ON si.document_id = d.id AND si.step_no = ws.step_no
         GROUP BY ws.workflow_id, ws.step_no, ws.role_code, au.full_name
         ORDER BY ws.workflow_id, ws.step_no`,
        params,
      ),
    ]);

    const stagesByWorkflow = new Map<string, CycleStageHealthInput[]>();
    for (const row of stages.rows) {
      const list = stagesByWorkflow.get(row.workflow_id as string) ?? [];
      list.push({
        stepNo: row.step_no as number,
        roleCode: (row.role_code as string | null) ?? null,
        assigneeName: (row.assignee_name as string | null) ?? null,
        decided: row.decided as number,
        returned: row.returned as number,
        avgHours: (row.avg_hours as number | null) ?? null,
        pending: row.pending as number,
        oldestPendingHours: (row.oldest_pending_hours as number | null) ?? null,
      });
      stagesByWorkflow.set(row.workflow_id as string, list);
    }

    const items = cycles.rows.map((row): CycleHealthRow => {
      const cycleStages = stagesByWorkflow.get(row.workflow_id as string) ?? [];
      const health = cycleHealth({
        submitted: row.submitted as number,
        returnedPapers: row.returned_papers as number,
        pending: row.pending as number,
        stages: cycleStages,
      });
      return {
        workflowId: row.workflow_id as string,
        code: row.code as string,
        name: row.name as string,
        typeCode: (row.type_code as string | null) ?? null,
        typeNameEn: (row.type_name_en as string | null) ?? null,
        typeNameAr: (row.type_name_ar as string | null) ?? null,
        submitted: row.submitted as number,
        pending: row.pending as number,
        decided: health.decided,
        score: health.score,
        returnRate: health.returnRate,
        avgStageHours: health.avgStageHours,
        blockingStage: health.blockingStage,
        stages: cycleStages.map((stage) => ({
          ...stage,
          returnRate: stage.decided === 0 ? null : Math.round((stage.returned / stage.decided) * 1000) / 10,
        })),
      };
    });
    return { items, months };
  }
}
