import type pg from 'pg';
import { forbidden } from '../shared/errors.js';
import { hasAnyRole, hasRole, type Principal } from '../domain/authorization.js';
import { ALL_SITE_ROLES, ROLE } from '../domain/roles.js';

export interface DashboardFilters {
  siteId?: string | undefined;
  months: number;
}

export interface DashboardSummary {
  byDepartment: { departmentId: string | null; nameEn: string; nameAr: string; count: number; amount: string }[];
  pendingByStage: { stepNo: number; roleCode: string; count: number }[];
  byTypeMonth: { month: string; typeCode: string; count: number }[];
  returnedRate: { submitted: number; returned: number };
}

const ALLOWED = [ROLE.FINANCE_MANAGER, ROLE.CFO, ROLE.GM, ROLE.FACTORY_MANAGER, ROLE.DEPT_MANAGER] as const;
const CACHE_TTL_MS = 5 * 60_000;

/** Aggregate reads for the dashboards screen (spec 8.3), cached per scope for five minutes. */
export class DashboardService {
  private readonly cache = new Map<string, { at: number; value: DashboardSummary }>();

  constructor(private readonly pool: pg.Pool) {}

  async summary(p: Principal, f: DashboardFilters): Promise<DashboardSummary> {
    if (!hasAnyRole(p, [...ALLOWED])) throw forbidden('No access to dashboards');
    // Scope: CFO/GM see all factories; factory managers their factories; department managers their departments.
    const siteIds = hasAnyRole(p, ALL_SITE_ROLES) ? null : p.siteIds;
    const deptIds = hasRole(p, ROLE.DEPT_MANAGER) && !hasAnyRole(p, [ROLE.FACTORY_MANAGER, ...ALL_SITE_ROLES]) ? p.managedDepartmentIds : null;
    const key = JSON.stringify({ s: siteIds, d: deptIds, f });
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;

    const where: string[] = ["d.status <> 'DRAFT'"];
    const params: unknown[] = [];
    if (f.siteId) { params.push(f.siteId); where.push(`d.site_id = $${params.length}`); }
    else if (siteIds) { params.push(siteIds); where.push(`d.site_id = ANY($${params.length})`); }
    if (deptIds) { params.push(deptIds.length ? deptIds : ['00000000-0000-0000-0000-000000000000']); where.push(`d.department_id = ANY($${params.length})`); }
    const cond = where.join(' AND ');

    const [byDepartment, pendingByStage, byTypeMonth, returned] = await Promise.all([
      this.pool.query(
        `SELECT d.department_id AS "departmentId", coalesce(dep.name_en, '') AS "nameEn", coalesce(dep.name_ar, '') AS "nameAr",
                count(*)::int AS count, coalesce(sum(d.amount), 0)::text AS amount
         FROM documents d LEFT JOIN departments dep ON dep.id = d.department_id
         WHERE ${cond} GROUP BY 1, 2, 3 ORDER BY count DESC`,
        params,
      ),
      this.pool.query(
        `SELECT d.current_step AS "stepNo", ws.role_code AS "roleCode", count(*)::int AS count
         FROM documents d JOIN workflow_steps ws ON ws.workflow_id = d.workflow_id AND ws.step_no = d.current_step
         WHERE ${cond} AND d.status = 'IN_REVIEW' GROUP BY 1, 2 ORDER BY 1`,
        params,
      ),
      this.pool.query(
        `SELECT to_char(date_trunc('month', d.submitted_at), 'YYYY-MM') AS month, dt.code AS "typeCode", count(*)::int AS count
         FROM documents d JOIN document_types dt ON dt.id = d.doc_type_id
         WHERE ${cond} AND d.submitted_at >= date_trunc('month', now()) - ($${params.length + 1} || ' months')::interval
         GROUP BY 1, 2 ORDER BY 1`,
        [...params, String(f.months - 1)],
      ),
      this.pool.query(
        `SELECT count(*) FILTER (WHERE d.submitted_at IS NOT NULL)::int AS submitted,
                count(*) FILTER (WHERE d.status IN ('RETURNED', 'RETURNED_TO_ADMIN') OR d.revision > 1)::int AS returned
         FROM documents d WHERE ${cond}`,
        params,
      ),
    ]);

    const value: DashboardSummary = {
      byDepartment: byDepartment.rows,
      pendingByStage: pendingByStage.rows,
      byTypeMonth: byTypeMonth.rows,
      returnedRate: returned.rows[0] ?? { submitted: 0, returned: 0 },
    };
    this.cache.set(key, { at: Date.now(), value });
    return value;
  }
}
