import { __MonitoringService_papers as __delegate_MonitoringService_papers } from './paper-aggregates.js';
import type pg from 'pg';
import { forbidden, forbiddenBecause } from '../../shared/errors.js';
import { resolveScopeSiteIds, scopeAllowsSite, siteScope, type Principal } from '../../domain/authorization.js';
import { can } from '../../domain/capabilities.js';
import { MONITORING_PEOPLE_LIMIT, MONITORING_PAPERS_LIMIT, NO_MATCH_ID } from '../../shared/constants.js';
import { emptyCounts, addCounts, mergeMoney, moneyList } from './paper-aggregates.js';
import type { PersonRow, MoneyTotals, PersonTypeRow, Measure, MeasurePaper, MonthWindow } from './paper-aggregates.js';
import { monthBounds } from './paper-aggregates.js';

/** The one condition each measure means, so the list and the count cannot drift apart. */
const MEASURE_CONDITION: Record<Measure, string> = {
  raised: 'true',
  withdrawn: "d.status = 'CANCELLED'",
  paid: "d.status = 'PAID'",
  purchasing: "w.terminal_state = 'AT_PURCHASING' AND d.status IN ('AT_PURCHASING', 'APPROVED', 'PAID')",
};

export class MonitoringService {
constructor( readonly pool: pg.Pool) {}
 /**
   * The finance team reads every person it may see. Every other signed-in person reads the people of his
   * own department, which is what he asked for: "the normal user sees only who made papers in his
   * department". Null means no narrowing.
   */
  require(p: Principal): readonly string[] | null {
    if (can(p, 'reports.monitoring')) return null;
    if (can(p, 'reports.monitoring.department')) return p.departmentId ? [p.departmentId] : [];
    throw forbidden('Per-person monitoring is for the finance team');
  }
async people(p: Principal, year: number, activeSiteId: string | undefined, window?: MonthWindow): Promise<{ scope: 'all' | 'department'; items: PersonRow[] }> {
    const deptIds = this.require(p);
    const vis = siteScope(p);
    if (activeSiteId !== undefined && !scopeAllowsSite(vis, activeSiteId)) throw forbiddenBecause('no_location_access', 'No access to this location');
    const resolved = await resolveScopeSiteIds(this.pool, vis);
    const siteFilter = activeSiteId !== undefined ? [activeSiteId] : resolved === null ? null : resolved.length > 0 ? resolved : [NO_MATCH_ID];
    const [papers, steps, accounts] = await Promise.all([
      this.papers(year, siteFilter, deptIds, window), this.steps(year, siteFilter, deptIds, window), this.accounts(p, deptIds),
    ]);
    const rows: PersonRow[] = [];
    for (const account of accounts) {
      const own = papers.get(account.userId);
      // With one factory in view, the people of that factory are the ones worth a row; a paper raised
      // there keeps its author visible even when the account itself is assigned to another factory.
      if (activeSiteId !== undefined && !own && !account.siteIds.includes(activeSiteId) && account.departmentSiteId !== activeSiteId) continue;
      const row: PersonRow = {
        userId: account.userId,
        publicId: account.publicId,
        fullName: account.fullName,
        departmentNameEn: account.departmentNameEn,
        departmentNameAr: account.departmentNameAr,
        siteCodes: account.siteCodes,
        counts: emptyCounts(),
        money: [],
        waitingOnThem: steps.get(account.userId)?.waiting ?? 0,
        avgDecisionHours: steps.get(account.userId)?.avgDecisionHours ?? null,
        byType: [],
      };
      if (own) {
        const byCurrency = new Map<string, MoneyTotals>();
        for (const type of own.types.values()) {
          addCounts(row.counts, type.counts);
          for (const m of type.money.values()) mergeMoney(byCurrency, m);
          row.byType.push({
            docTypeId: type.docTypeId,
            code: type.code,
            nameEn: type.nameEn,
            nameAr: type.nameAr,
            counts: type.counts,
            money: type.money,
          });
        }
        row.money = moneyList(byCurrency);
        row.byType.sort((a, b) => a.code.localeCompare(b.code));
      }
      rows.push(row);
    }
    const items = rows.sort((a, b) => b.counts.raised - a.counts.raised || a.fullName.localeCompare(b.fullName)).slice(0, MONITORING_PEOPLE_LIMIT);
    return { scope: deptIds === null ? 'all' : 'department', items };
  }
 async steps(year: number, siteIds: readonly string[] | null, deptIds: readonly string[] | null = null, window?: MonthWindow): Promise<Map<string, { waiting: number; avgDecisionHours: number | null }>> {
    const bounds = monthBounds(window, 4);
    const r = await this.pool.query(
      `WITH open_step AS (
         SELECT d.id AS document_id, d.site_id, ws.role_code, ws.resolver, dep.manager_user_id
         FROM documents d
         JOIN workflow_steps ws ON ws.workflow_id = d.workflow_id AND ws.step_no = d.current_step
         LEFT JOIN departments dep ON dep.id = d.department_id
         WHERE d.status = 'IN_REVIEW'
           AND d.created_at >= make_timestamptz($1::int, 1, 1, 0, 0, 0) AND d.created_at < make_timestamptz($1::int + 1, 1, 1, 0, 0, 0)
           AND ($2::uuid[] IS NULL OR d.site_id = ANY($2::uuid[]))
           AND ($3::uuid[] IS NULL OR d.department_id = ANY($3::uuid[]))${bounds.sql}
       ), holders AS (
         SELECT o.manager_user_id AS user_id, o.document_id
         FROM open_step o WHERE o.resolver = 'creator_department_manager' AND o.manager_user_id IS NOT NULL
         UNION
         SELECT u.id, o.document_id
         FROM open_step o
         JOIN roles r ON r.code = o.role_code
         JOIN user_roles ur ON ur.role_id = r.id
         JOIN users u ON u.id = ur.user_id AND u.status = 'active'
         WHERE o.resolver <> 'creator_department_manager'
           AND (r.top_approver AND r.active OR EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = o.site_id))
       ), waiting AS (
         SELECT user_id, count(DISTINCT document_id)::int AS waiting FROM holders GROUP BY 1
       ), decided AS (
         SELECT si.assignee_id AS user_id, avg(EXTRACT(EPOCH FROM (si.decided_at - si.assigned_at)) / 3600.0) AS avg_hours
         FROM step_instances si
         JOIN documents d ON d.id = si.document_id
         WHERE si.decided_at IS NOT NULL
           AND d.created_at >= make_timestamptz($1::int, 1, 1, 0, 0, 0) AND d.created_at < make_timestamptz($1::int + 1, 1, 1, 0, 0, 0)
           AND ($2::uuid[] IS NULL OR d.site_id = ANY($2::uuid[]))
           AND ($3::uuid[] IS NULL OR d.department_id = ANY($3::uuid[]))${bounds.sql}
         GROUP BY 1
       )
       SELECT COALESCE(w.user_id, dec.user_id) AS user_id, COALESCE(w.waiting, 0) AS waiting, dec.avg_hours
       FROM waiting w FULL JOIN decided dec ON dec.user_id = w.user_id`,
      [year, siteIds, deptIds, ...bounds.values],
    );
    const out = new Map<string, { waiting: number; avgDecisionHours: number | null }>();
    for (const x of r.rows) {
      if (!x.user_id) continue;
      out.set(x.user_id as string, {
        waiting: x.waiting as number,
        avgDecisionHours: x.avg_hours === null ? null : Math.round(Number(x.avg_hours) * 10) / 10,
      });
    }
    return out;
  }
 async accounts(p: Principal, deptIds: readonly string[] | null = null): Promise<
    { userId: string; publicId: string; fullName: string; departmentNameEn: string | null; departmentNameAr: string | null; siteCodes: string[]; siteIds: string[]; departmentSiteId: string | null }[]
  > {
    const vis = siteScope(p);
    const r = await this.pool.query(
      `SELECT u.id, u.public_id, u.full_name, dep.name_en AS department_name_en, dep.name_ar AS department_name_ar, dep.site_id AS department_site_id,
              COALESCE((SELECT array_agg(us.site_id) FROM user_sites us WHERE us.user_id = u.id), '{}') AS site_ids,
              COALESCE((SELECT array_agg(s.code ORDER BY s.code) FROM user_sites us JOIN sites s ON s.id = us.site_id WHERE us.user_id = u.id), '{}') AS site_codes
       FROM users u
       LEFT JOIN departments dep ON dep.id = u.department_id
       WHERE u.status = 'active'
         AND ($1::uuid[] IS NULL OR u.department_id = ANY($1::uuid[]) OR u.id = $2)
       ORDER BY u.full_name`,
      [deptIds, p.id],
    );
    return r.rows
      .map((x) => ({
        userId: x.id as string,
        publicId: x.public_id as string,
        fullName: x.full_name as string,
        departmentNameEn: (x.department_name_en as string | null) ?? null,
        departmentNameAr: (x.department_name_ar as string | null) ?? null,
        siteCodes: (x.site_codes as string[]) ?? [],
        siteIds: (x.site_ids as string[]) ?? [],
        departmentSiteId: (x.department_site_id as string | null) ?? null,
      }))
      .filter((u) => {
        if (u.userId === p.id) return true;
        if (u.siteIds.length === 0 && u.departmentSiteId === null) return vis.kind !== 'sites';
        if (u.siteIds.some((s) => scopeAllowsSite(vis,s))) return true;
        return u.departmentSiteId !== null && scopeAllowsSite(vis,u.departmentSiteId);
      });
  }

  papers(year: number, siteIds: readonly string[] | null, deptIds: readonly string[] | null = null, window?: MonthWindow): Promise<Map<string, { types: Map<string, PersonTypeRow> }>> { return __delegate_MonitoringService_papers.call(this, year, siteIds, deptIds, window); }

  /**
   * The papers behind one measure. His words: "modules/icons for everything ... clicking any one shows
   * under it a list expressing it, not just an explanation". The same scope decides what may be listed.
   */
  async papersFor(p: Principal, f: { year: number; measure: Measure; userId?: string | undefined; activeSiteId?: string | undefined; window?: MonthWindow }): Promise<MeasurePaper[]> {
    const deptIds = this.require(p);
    const vis = siteScope(p);
    if (f.activeSiteId !== undefined && !scopeAllowsSite(vis, f.activeSiteId)) throw forbiddenBecause('no_location_access', 'No access to this location');
    const resolved = await resolveScopeSiteIds(this.pool, vis);
    const siteIds = f.activeSiteId !== undefined ? [f.activeSiteId] : resolved;
    const bounds = monthBounds(f.window, 5);
    const params: unknown[] = [f.year, siteIds, deptIds, f.userId ?? null, ...bounds.values];
    const r = await this.pool.query(
      `SELECT d.id, d.number, t.code AS "typeCode", t.name_en AS "typeNameEn", t.name_ar AS "typeNameAr",
              d.status, coalesce(d.amount::text, '') AS amount, coalesce(d.currency, '') AS currency,
              d.created_at AS "createdAt", u.full_name AS "personName", u.id AS "personId"
         FROM documents d
         JOIN document_types t ON t.id = d.doc_type_id
         JOIN workflows w ON w.id = d.workflow_id
         JOIN users u ON u.id = d.creator_id
        WHERE d.created_at >= make_timestamptz($1::int, 1, 1, 0, 0, 0) AND d.created_at < make_timestamptz($1::int + 1, 1, 1, 0, 0, 0)
          AND d.status <> 'DRAFT'
          AND ($2::uuid[] IS NULL OR d.site_id = ANY($2::uuid[]))
          AND ($3::uuid[] IS NULL OR d.department_id = ANY($3::uuid[]))
          AND ($4::uuid IS NULL OR d.creator_id = $4)${bounds.sql}
          AND ${MEASURE_CONDITION[f.measure]}
        ORDER BY d.created_at DESC
        LIMIT ${MONITORING_PAPERS_LIMIT}`,
      params,
    );
    return r.rows.map((x) => ({ ...x, amount: String(x.amount) })) as MeasurePaper[];
  }
}

