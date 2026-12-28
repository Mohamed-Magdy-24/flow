import type pg from 'pg';
import { resolveScopeSiteIds, siteScope, type Principal } from '../../domain/authorization.js';
import type { TableData } from './tabular-export.js';
import type { SetupCounts } from './setup-assistant.js';

/** Per-department and per-person paper reports, scoped to the locations the reader may see. */
export class ReportsService {
  constructor(private readonly pool: pg.Pool) {}

  private async scopeWhere(p: Principal): Promise<{ cond: string; params: unknown[] }> {
    const siteIds = await resolveScopeSiteIds(this.pool, siteScope(p));
    return siteIds === null
      ? { cond: "d.status <> 'DRAFT'", params: [] }
      : { cond: "d.status <> 'DRAFT' AND d.site_id = ANY($1::uuid[])", params: [siteIds] };
  }

  async byDepartment(p: Principal): Promise<TableData> {
    const { cond, params } = await this.scopeWhere(p);
    const res = await this.pool.query(
      `SELECT coalesce(dep.name_en, '') AS name_en, coalesce(dep.name_ar, '') AS name_ar,
              count(*)::int AS papers,
              count(*) FILTER (WHERE d.status = 'IN_REVIEW')::int AS in_review,
              count(*) FILTER (WHERE d.status IN ('APPROVED', 'PAID'))::int AS approved,
              count(*) FILTER (WHERE d.status IN ('RETURNED', 'RETURNED_TO_ADMIN'))::int AS returned,
              coalesce(sum(d.amount), 0)::text AS amount
         FROM documents d LEFT JOIN departments dep ON dep.id = d.department_id
        WHERE ${cond}
        GROUP BY dep.name_en, dep.name_ar ORDER BY papers DESC`,
      params,
    );
    return {
      title: 'Papers by department',
      headers: ['Department (EN)', 'Department (AR)', 'Papers', 'In review', 'Approved', 'Returned', 'Total amount'],
      rows: res.rows.map((r) => [r.name_en, r.name_ar, r.papers, r.in_review, r.approved, r.returned, r.amount]),
    };
  }

  async byPerson(p: Principal): Promise<TableData> {
    const { cond, params } = await this.scopeWhere(p);
    const res = await this.pool.query(
      `SELECT u.full_name, u.email, coalesce(dep.name_en, '') AS department,
              count(*)::int AS papers,
              count(*) FILTER (WHERE d.status = 'IN_REVIEW')::int AS in_review,
              count(*) FILTER (WHERE d.status IN ('APPROVED', 'PAID'))::int AS approved,
              count(*) FILTER (WHERE d.status IN ('RETURNED', 'RETURNED_TO_ADMIN'))::int AS returned,
              coalesce(sum(d.amount), 0)::text AS amount
         FROM documents d
         JOIN users u ON u.id = d.creator_id
         LEFT JOIN departments dep ON dep.id = d.department_id
        WHERE ${cond}
        GROUP BY u.full_name, u.email, dep.name_en ORDER BY papers DESC`,
      params,
    );
    return {
      title: 'Papers by person',
      headers: ['Person', 'Email', 'Department', 'Papers', 'In review', 'Approved', 'Returned', 'Total amount'],
      rows: res.rows.map((r) => [r.full_name, r.email, r.department, r.papers, r.in_review, r.approved, r.returned, r.amount]),
    };
  }

  async setupCounts(): Promise<SetupCounts> {
    const count = async (sql: string): Promise<number> => Number((await this.pool.query(sql)).rows[0]?.n ?? 0);
    const [sites, departments, users, documentTypes, workflowsWithSteps, papers, integrations] = await Promise.all([
      count('SELECT count(*)::int AS n FROM sites WHERE NOT is_demo'),
      count('SELECT count(*)::int AS n FROM departments d JOIN sites s ON s.id = d.site_id WHERE NOT s.is_demo'),
      count('SELECT count(*)::int AS n FROM users'),
      count('SELECT count(*)::int AS n FROM document_types'),
      count('SELECT count(DISTINCT workflow_id)::int AS n FROM workflow_steps'),
      count('SELECT count(*)::int AS n FROM documents'),
      count('SELECT count(*)::int AS n FROM integrations').catch(() => 0),
    ]);
    return { sites, departments, users, documentTypes, workflowsWithSteps, papers, integrations };
  }
}
