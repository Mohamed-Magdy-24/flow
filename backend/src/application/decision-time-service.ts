import type pg from 'pg';
import { NO_MATCH_ID } from '../shared/constants.js';
import { forbidden } from '../shared/errors.js';
import { hasAnyRole, hasRole, resolveScopeSiteIds, scopeAllowsSite, siteScope, type Principal } from '../domain/authorization.js';
import { ROLE } from '../domain/roles.js';
import { can } from '../domain/capabilities.js';

/**
 * His words: "average decision time: a card for each person with his photo, name, meter/percentage, and
 * the time he spent on each paper, side by side" and "who delayed the paper, and who holds the paper now
 * exactly". So the report answers per person, from the steps the server actually recorded: the hours
 * between the moment a step was put in front of that person and the moment he decided it, with the paper
 * it was and who is holding it today.
 *
 * Only decided steps with a named assignee count here. A step that resolves to a role without a person is
 * counted by the stage report, not attributed to somebody who never held it.
 *
 * The hours keep three decimals. Rounded to one, a decision made in two minutes became 0.0 and the meter
 * that compares people had nothing to draw: the running app showed an empty bar beside a real decision.
 */

export interface DecisionTimePaper {
  documentId: string;
  number: string | null;
  typeCode: string;
  typeNameEn: string;
  typeNameAr: string;
  stepNo: number;
  roleCode: string;
  /** When the paper reached that person, and when he decided it. */
  from: string;
  to: string;
  hours: number;
  decision: 'approved' | 'returned';
  /** Who holds the paper now, and at which stage. */
  currentStepNo: number;
  currentHolder: string;
}

export interface DecisionTimePerson {
  userId: string;
  name: string;
  roleCode: string;
  /** Whether a photo is stored, so the card can show it without asking for a missing one. */
  hasPhoto: boolean;
  decidedCount: number;
  avgHours: number;
  totalHours: number;
  papers: DecisionTimePaper[];
}

export interface DecisionTimeReport {
  people: DecisionTimePerson[];
  byType: { typeCode: string; nameEn: string; nameAr: string; avgHours: number; count: number }[];
  /** True when the paper lists were cut at the cap, so the page can say so instead of implying all. */
  truncated: boolean;
}

/** Papers shown per person. A card is a summary; the whole list is a different question. */
const PAPERS_PER_PERSON = 40;

const HOURS = `(EXTRACT(EPOCH FROM (si.decided_at - si.assigned_at)) / 3600)`;

export class DecisionTimeService {
  constructor(private readonly pool: pg.Pool) {}

  async report(p: Principal, siteId?: string): Promise<DecisionTimeReport> {
    if (!can(p, 'reports.dashboards') || !can(p, 'reports.view.summary')) throw forbidden('No access to dashboards');
    const vis = siteScope(p);
    if (siteId && !scopeAllowsSite(vis, siteId)) throw forbidden('No access to this location');
    const siteIds = vis.kind === 'allExcept' ? await resolveScopeSiteIds(this.pool, vis)
      : vis.kind === 'sites' ? vis.ids : null;
    const deptIds = hasRole(p, ROLE.DEPT_MANAGER) && !hasAnyRole(p, [ROLE.FACTORY_MANAGER]) && vis.kind === 'sites'
      ? p.managedDepartmentIds : null;
    const where = ["d.status <> 'DRAFT'", 'si.assigned_at IS NOT NULL', 'si.decided_at IS NOT NULL', 'si.assignee_id IS NOT NULL'];
    const params: unknown[] = [];
    if (siteId) { params.push(siteId); where.push(`d.site_id = $${params.length}`); }
    else if (siteIds) { params.push(siteIds); where.push(`d.site_id = ANY($${params.length})`); }
    if (deptIds) { params.push(deptIds.length ? deptIds : [NO_MATCH_ID]); where.push(`d.department_id = ANY($${params.length})`); }
    const cond = where.join(' AND ');

    const [people, papers, byType] = await Promise.all([
      this.pool.query(
        `SELECT si.assignee_id AS "userId", u.full_name AS name, coalesce(ws.role_code, '') AS "roleCode",
                (u.avatar_updated_at IS NOT NULL) AS "hasPhoto",
                count(*)::int AS "decidedCount",
                round(avg(${HOURS})::numeric, 3)::float AS "avgHours",
                round(sum(${HOURS})::numeric, 3)::float AS "totalHours"
           FROM step_instances si
           JOIN documents d ON d.id = si.document_id
           JOIN workflow_steps ws ON ws.workflow_id = d.workflow_id AND ws.step_no = si.step_no
           JOIN users u ON u.id = si.assignee_id
          WHERE ${cond}
          GROUP BY 1, 2, 3, 4
          ORDER BY "avgHours" DESC, name ASC`,
        params,
      ),
      this.pool.query(
        `SELECT si.assignee_id AS "userId", si.document_id AS "documentId", d.number,
                t.code AS "typeCode", t.name_en AS "typeNameEn", t.name_ar AS "typeNameAr",
                si.step_no AS "stepNo", coalesce(ws.role_code, '') AS "roleCode",
                si.assigned_at AS "from", si.decided_at AS "to",
                round(${HOURS}::numeric, 3)::float AS hours, si.decision,
                d.current_step AS "currentStepNo",
                coalesce(cws.role_code, cau.full_name, '') AS "currentHolder"
           FROM step_instances si
           JOIN documents d ON d.id = si.document_id
           JOIN document_types t ON t.id = d.doc_type_id
           JOIN workflow_steps ws ON ws.workflow_id = d.workflow_id AND ws.step_no = si.step_no
           LEFT JOIN workflow_steps cws ON cws.workflow_id = d.workflow_id AND cws.step_no = d.current_step
           LEFT JOIN users cau ON cau.id = cws.assignee_user_id
          WHERE ${cond}
          ORDER BY si.decided_at DESC`,
        params,
      ),
      this.pool.query(
        `SELECT t.code AS "typeCode", t.name_en AS "nameEn", t.name_ar AS "nameAr",
                round(avg(${HOURS})::numeric, 3)::float AS "avgHours", count(*)::int AS count
           FROM step_instances si
           JOIN documents d ON d.id = si.document_id
           JOIN document_types t ON t.id = d.doc_type_id
          WHERE ${cond}
          GROUP BY 1, 2, 3 ORDER BY "avgHours" DESC`,
        params,
      ),
    ]);

    const rows = papers.rows as (DecisionTimePaper & { userId: string })[];
    const byUser = new Map<string, DecisionTimePaper[]>();
    for (const row of rows) {
      const list = byUser.get(row.userId) ?? [];
      if (list.length < PAPERS_PER_PERSON) {
        const { userId: _userId, ...paper } = row;
        list.push({ ...paper, hours: Number(paper.hours) });
      }
      byUser.set(row.userId, list);
    }
    return {
      people: (people.rows as Omit<DecisionTimePerson, 'papers'>[]).map((person) => ({
        ...person,
        avgHours: Number(person.avgHours),
        totalHours: Number(person.totalHours),
        papers: byUser.get(person.userId) ?? [],
      })),
      byType: (byType.rows as DecisionTimeReport['byType']).map((row) => ({ ...row, avgHours: Number(row.avgHours) })),
      truncated: rows.length > people.rows.length * PAPERS_PER_PERSON,
    };
  }
}
