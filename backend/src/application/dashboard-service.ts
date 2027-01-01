import { NO_MATCH_ID } from '../shared/constants.js';
import type pg from 'pg';
import { forbidden, forbiddenBecause } from '../shared/errors.js';
import { hasAnyRole, hasRole, resolveScopeSiteIds, scopeAllowsSite, siteScope, type Principal, type SiteScope } from '../domain/authorization.js';
import { ROLE } from '../domain/roles.js';
import { can } from '../domain/capabilities.js';
import { LruCache } from '../shared/lru-cache.js';

export interface DashboardFilters {
  siteId?: string | undefined;
  months: number;
  /** The viewer's IANA zone. Month buckets are the viewer's months, not the database's. */
  timeZone?: string | undefined;
}

export interface DashboardSummary {
  byDepartment: { departmentId: string | null; nameEn: string; nameAr: string; count: number; amount: string }[];
  pendingByStage: { stepNo: number; roleCode: string; count: number }[];
  byTypeMonth: { month: string; typeCode: string; count: number }[];
  byMonth: { month: string; submitted: number; approved: number }[];
  returnedRate: { submitted: number; returned: number };
  /** Papers that finished and were accepted, all time: approved or paid, never windowed by months. */
  accepted: number;
  avgApprovalByStage: { stepNo: number; roleCode: string; avgHours: number; count: number }[];
  avgDecisionHours: number | null;
}

const CACHE_TTL_MS = 5 * 60_000;
/** Scopes computed in the same burst expire spread over this window instead of all at once. */
const CACHE_TTL_JITTER_MS = 30_000;

/** Deterministic per-scope jitter: the same scope always gets the same offset, no clock games. */
function ttlJitterMs(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return hash % CACHE_TTL_JITTER_MS;
}
/** Upper bound on cached scopes so filter combinations cannot grow memory without limit. */
export const DASHBOARD_CACHE_MAX = 200;

/** Aggregate reads for the dashboards screen (spec 8.3), cached per scope for five minutes. */
export class DashboardService {
  private readonly cache = new LruCache<string, { at: number; value: DashboardSummary }>(DASHBOARD_CACHE_MAX);
  /** Requests for a scope that is being computed wait for that one computation instead of starting their own. */
  private readonly inflight = new Map<string, Promise<DashboardSummary>>();
  /**
   * Bumped on every invalidation. A computation that started before a write may still answer the
   * requests already waiting on it, but it must not store its pre-write numbers as the fresh
   * cache entry, and requests arriving after the write must not join it.
   */
  private generation = 0;

  constructor(private readonly pool: pg.Pool) {}

  /**
   * Forget every cached summary. A write anywhere can change what a dashboard shows, and a person who
   * has just submitted a paper must not be shown the numbers from before they submitted it.
   */
  invalidate(): void {
    this.generation += 1;
    this.cache.clear();
  }

  async summary(p: Principal, f: DashboardFilters): Promise<DashboardSummary> {
    if (!can(p, 'reports.dashboards') || !can(p, 'reports.view.summary')) throw forbidden('No access to dashboards');
    // Scope: the typed site scope, resolved to concrete ids so a factory a
    // deny closes never reaches the aggregates. A named factory outside the
    // scope is refused here too, not only by the active-site header check.
    const vis = siteScope(p);
    if (f.siteId && !scopeAllowsSite(vis, f.siteId)) throw forbiddenBecause('no_location_access', 'No access to this location');
    const deptIds = hasRole(p, ROLE.DEPT_MANAGER) && !hasAnyRole(p, [ROLE.FACTORY_MANAGER]) && vis.kind === 'sites' ? p.managedDepartmentIds : null;
    const key = JSON.stringify({ s: vis, d: deptIds, f });
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS + ttlJitterMs(key)) return hit.value;
    if (hit) this.cache.delete(key);
    const generation = this.generation;
    const inflightKey = `${generation}:${key}`;
    const running = this.inflight.get(inflightKey);
    if (running) return running;
    const computation = this.compute(vis, deptIds, f).then((value) => {
      if (generation === this.generation) this.cache.set(key, { at: Date.now(), value });
      return value;
    });
    this.inflight.set(inflightKey, computation);
    try {
      return await computation;
    } finally {
      this.inflight.delete(inflightKey);
    }
  }

  private async compute(scope: SiteScope, deptIds: readonly string[] | null, f: DashboardFilters): Promise<DashboardSummary> {
    // Resolved here, on a cache miss only: allExcept reads the sites table,
    // the other scopes never touch it.
    const siteIds = scope.kind === 'allExcept' ? await resolveScopeSiteIds(this.pool, scope)
      : scope.kind === 'sites' ? scope.ids : null;
    const where: string[] = ["d.status <> 'DRAFT'"];
    const params: unknown[] = [];
    if (f.siteId) { params.push(f.siteId); where.push(`d.site_id = $${params.length}`); }
    else if (siteIds) { params.push(siteIds); where.push(`d.site_id = ANY($${params.length})`); }
    if (deptIds) { params.push(deptIds.length ? deptIds : [NO_MATCH_ID]); where.push(`d.department_id = ANY($${params.length})`); }
    const cond = where.join(' AND ');
    // The viewer's zone, never the database's: a paper submitted at 00:10 in Cairo belongs to Cairo's month.
    const zone = f.timeZone && f.timeZone !== 'UTC' ? f.timeZone : 'UTC';

    const [byDepartment, pendingByStage, byTypeMonth, byMonth, returned, avgByStage] = await Promise.all([
      this.pool.query(
        `SELECT d.department_id AS "departmentId", coalesce(dep.name_en, '') AS "nameEn", coalesce(dep.name_ar, '') AS "nameAr",
                count(*)::int AS count, coalesce(sum(d.amount), 0)::text AS amount
         FROM documents d LEFT JOIN departments dep ON dep.id = d.department_id
         WHERE ${cond} GROUP BY 1, 2, 3 ORDER BY count DESC`,
        params,
      ),
      this.pool.query(
        `SELECT d.current_step AS "stepNo", coalesce(ws.role_code, au.full_name, '') AS "roleCode", count(*)::int AS count
         FROM documents d JOIN workflow_steps ws ON ws.workflow_id = d.workflow_id AND ws.step_no = d.current_step
         LEFT JOIN users au ON au.id = ws.assignee_user_id
         WHERE ${cond} AND d.status = 'IN_REVIEW' GROUP BY 1, 2 ORDER BY 1`,
        params,
      ),
      this.pool.query(
        `SELECT to_char(date_trunc('month', d.submitted_at AT TIME ZONE $${params.length + 2}), 'YYYY-MM') AS month, dt.code AS "typeCode", count(*)::int AS count
         FROM documents d JOIN document_types dt ON dt.id = d.doc_type_id
         WHERE ${cond} AND d.submitted_at >= (date_trunc('month', now() AT TIME ZONE $${params.length + 2}) - ($${params.length + 1} || ' months')::interval) AT TIME ZONE $${params.length + 2}
         GROUP BY 1, 2 ORDER BY 1`,
        [...params, String(f.months - 1), zone],
      ),
      this.pool.query(
        `SELECT to_char(m.month, 'YYYY-MM') AS month,
                coalesce(s.submitted, 0)::int AS submitted,
                coalesce(a.approved, 0)::int AS approved
         FROM generate_series(date_trunc('month', now() AT TIME ZONE $${params.length + 2}) - ($${params.length + 1} || ' months')::interval, date_trunc('month', now() AT TIME ZONE $${params.length + 2}), '1 month') AS m(month)
         LEFT JOIN (SELECT date_trunc('month', d.submitted_at AT TIME ZONE $${params.length + 2}) AS month, count(*) AS submitted FROM documents d WHERE ${cond} AND d.submitted_at IS NOT NULL GROUP BY 1) s ON s.month = m.month
         LEFT JOIN (SELECT date_trunc('month', d.updated_at AT TIME ZONE $${params.length + 2}) AS month, count(*) AS approved FROM documents d WHERE ${cond} AND d.status IN ('APPROVED', 'PAID') GROUP BY 1) a ON a.month = m.month
         ORDER BY m.month`,
        [...params, String(f.months - 1), zone],
      ),
      this.pool.query(
        `SELECT count(*) FILTER (WHERE d.submitted_at IS NOT NULL)::int AS submitted,
                count(*) FILTER (WHERE d.status IN ('RETURNED', 'RETURNED_TO_ADMIN') OR d.revision > 1)::int AS returned,
                count(*) FILTER (WHERE d.status IN ('APPROVED', 'PAID'))::int AS accepted
         FROM documents d WHERE ${cond}`,
        params,
      ),
      this.pool.query(
        `SELECT si.step_no AS "stepNo", coalesce(ws.role_code, au.full_name, '') AS "roleCode",
                round(avg(EXTRACT(EPOCH FROM (si.decided_at - si.assigned_at)) / 3600)::numeric, 1)::float AS "avgHours",
                count(*)::int AS count
         FROM step_instances si
         JOIN documents d ON d.id = si.document_id
         JOIN workflow_steps ws ON ws.workflow_id = d.workflow_id AND ws.step_no = si.step_no
         LEFT JOIN users au ON au.id = ws.assignee_user_id
         WHERE ${cond} AND si.assigned_at IS NOT NULL AND si.decided_at IS NOT NULL
         GROUP BY 1, 2 ORDER BY 1`,
        params,
      ),
    ]);

    const stageRows = avgByStage.rows as { stepNo: number; roleCode: string; avgHours: number; count: number }[];
    const totalN = stageRows.reduce((a, r) => a + r.count, 0);
    const avgDecisionHours = totalN === 0 ? null : Math.round((stageRows.reduce((a, r) => a + r.avgHours * r.count, 0) / totalN) * 10) / 10;

    const counts = (returned.rows[0] ?? { submitted: 0, returned: 0, accepted: 0 }) as
      { submitted: number; returned: number; accepted: number };
    return {
      byDepartment: byDepartment.rows,
      pendingByStage: pendingByStage.rows,
      byTypeMonth: byTypeMonth.rows,
      byMonth: byMonth.rows,
      returnedRate: { submitted: counts.submitted, returned: counts.returned },
      accepted: counts.accepted,
      avgApprovalByStage: stageRows,
      avgDecisionHours,
    };
  }
}
