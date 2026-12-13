import type pg from 'pg';
import { z } from 'zod';
import { forbidden } from '../shared/errors.js';
import { visibleSiteIds, type Principal } from '../domain/authorization.js';
import { TOP_APPROVER_SQL } from '../domain/roles.js';
import { can } from '../domain/capabilities.js';
import { MONITORING_PEOPLE_LIMIT, NO_MATCH_ID } from '../shared/constants.js';

/** One figure per currency: a person can raise papers in more than one, and adding those up would invent a number. */
export interface MoneyTotals {
  currency: string;
  raised: number;
  withdrawn: number;
  paid: number;
  purchasing: number;
}

/** How many papers, in each of the four things the screen measures. */
export interface PaperCounts {
  raised: number;
  withdrawn: number;
  paid: number;
  purchasing: number;
  /** Papers raised with no amount on them, so the money column is known to be short by that many papers. */
  withoutAmount: number;
}

export interface PersonTypeRow {
  docTypeId: string;
  code: string;
  nameEn: string;
  nameAr: string;
  counts: PaperCounts;
  money: MoneyTotals[];
}

/** Everything the monitoring screen shows for one person, all of it read from the documents themselves. */
export interface PersonRow {
  userId: string;
  publicId: string;
  fullName: string;
  departmentNameEn: string | null;
  departmentNameAr: string | null;
  siteCodes: string[];
  counts: PaperCounts;
  money: MoneyTotals[];
  /** Papers waiting for this person's decision right now. */
  waitingOnThem: number;
  /** Average hours from a step reaching them to their decision, over the papers of this year. */
  avgDecisionHours: number | null;
  byType: PersonTypeRow[];
}

export const monitoringQuery = z
  .object({ year: z.coerce.number().int().min(2000).max(2100).default(() => new Date().getFullYear()) })
  .strict();

const money = (value: unknown): number => Math.round(Number(value ?? 0) * 100) / 100;

const emptyCounts = (): PaperCounts => ({ raised: 0, withdrawn: 0, paid: 0, purchasing: 0, withoutAmount: 0 });

const addCounts = (into: PaperCounts, from: PaperCounts): void => {
  into.raised += from.raised;
  into.withdrawn += from.withdrawn;
  into.paid += from.paid;
  into.purchasing += from.purchasing;
  into.withoutAmount += from.withoutAmount;
};

const emptyMoney = (currency: string): MoneyTotals => ({ currency, raised: 0, withdrawn: 0, paid: 0, purchasing: 0 });

const addMoney = (into: MoneyTotals, from: MoneyTotals): void => {
  into.raised = money(into.raised + from.raised);
  into.withdrawn = money(into.withdrawn + from.withdrawn);
  into.paid = money(into.paid + from.paid);
  into.purchasing = money(into.purchasing + from.purchasing);
};

const mergeMoney = (into: Map<string, MoneyTotals>, from: MoneyTotals): void => {
  const existing = into.get(from.currency) ?? emptyMoney(from.currency);
  addMoney(existing, from);
  into.set(from.currency, existing);
};

const moneyList = (byCurrency: Map<string, MoneyTotals>): MoneyTotals[] => [...byCurrency.values()].sort((a, b) => a.currency.localeCompare(b.currency));

/**
 * Per-person monitoring, read from the papers themselves. Nothing here is stored or estimated:
 * - raised: the papers the person created this year, once they were submitted (a draft is not a paper yet).
 * - withdrawn: of those, the ones the person cancelled (the paper came back to them and stopped).
 * - paid: of those, the ones the treasury recorded as paid, so the money has left.
 * - purchasing: of those, the ones whose cycle ends at purchasing and that reached that point or past it.
 * Amounts are reported per currency, because a total across currencies would be a number nobody can spend.
 */
export class MonitoringService {
  constructor(private readonly pool: pg.Pool) {}

  private require(p: Principal): void {
    if (!can(p, 'reports.monitoring')) throw forbidden('Per-person monitoring is for the finance team');
  }

  async people(p: Principal, year: number, activeSiteId: string | undefined): Promise<PersonRow[]> {
    this.require(p);
    const vis = visibleSiteIds(p);
    const siteFilter = activeSiteId !== undefined ? [activeSiteId] : vis === 'all' ? null : vis.length > 0 ? [...vis] : [NO_MATCH_ID];
    const [papers, steps, accounts] = await Promise.all([this.papers(year, siteFilter), this.steps(year, siteFilter), this.accounts(p)]);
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
    return rows.sort((a, b) => b.counts.raised - a.counts.raised || a.fullName.localeCompare(b.fullName)).slice(0, MONITORING_PEOPLE_LIMIT);
  }

  private async papers(year: number, siteIds: readonly string[] | null): Promise<Map<string, { types: Map<string, PersonTypeRow> }>> {
    const r = await this.pool.query(
      `SELECT d.creator_id, d.doc_type_id, t.code AS type_code, t.name_en AS type_name_en, t.name_ar AS type_name_ar,
              COALESCE(d.currency, '') AS currency,
              count(*)::int AS raised,
              count(*) FILTER (WHERE d.status = 'CANCELLED')::int AS withdrawn,
              count(*) FILTER (WHERE d.status = 'PAID')::int AS paid,
              count(*) FILTER (WHERE w.terminal_state = 'AT_PURCHASING' AND d.status IN ('AT_PURCHASING', 'APPROVED', 'PAID'))::int AS purchasing,
              count(*) FILTER (WHERE d.amount IS NULL)::int AS without_amount,
              COALESCE(SUM(d.amount), 0) AS raised_amount,
              COALESCE(SUM(d.amount) FILTER (WHERE d.status = 'CANCELLED'), 0) AS withdrawn_amount,
              COALESCE(SUM(d.amount) FILTER (WHERE d.status = 'PAID'), 0) AS paid_amount,
              COALESCE(SUM(d.amount) FILTER (WHERE w.terminal_state = 'AT_PURCHASING' AND d.status IN ('AT_PURCHASING', 'APPROVED', 'PAID')), 0) AS purchasing_amount
       FROM documents d
       JOIN document_types t ON t.id = d.doc_type_id
       JOIN workflows w ON w.id = d.workflow_id
       WHERE d.created_at >= make_timestamptz($1::int, 1, 1, 0, 0, 0) AND d.created_at < make_timestamptz($1::int + 1, 1, 1, 0, 0, 0)
         AND d.status <> 'DRAFT'
         AND ($2::uuid[] IS NULL OR d.site_id = ANY($2::uuid[]))
       GROUP BY 1, 2, 3, 4, 5, 6`,
      [year, siteIds],
    );
    const out = new Map<string, { types: Map<string, PersonTypeRow> }>();
    for (const x of r.rows) {
      const person = out.get(x.creator_id as string) ?? { types: new Map<string, PersonTypeRow>() };
      const key = x.doc_type_id as string;
      const type =
        person.types.get(key) ??
        ({ docTypeId: key, code: x.type_code, nameEn: x.type_name_en, nameAr: x.type_name_ar, counts: emptyCounts(), money: [] } satisfies PersonTypeRow);
      type.counts.raised += x.raised as number;
      type.counts.withdrawn += x.withdrawn as number;
      type.counts.paid += x.paid as number;
      type.counts.purchasing += x.purchasing as number;
      type.counts.withoutAmount += x.without_amount as number;
      const byCurrency = new Map(type.money.map((m) => [m.currency, m]));
      mergeMoney(byCurrency, {
        currency: x.currency as string,
        raised: money(x.raised_amount),
        withdrawn: money(x.withdrawn_amount),
        paid: money(x.paid_amount),
        purchasing: money(x.purchasing_amount),
      });
      type.money = moneyList(byCurrency);
      person.types.set(key, type);
      out.set(x.creator_id as string, person);
    }
    return out;
  }

  /**
   * What is waiting on each person right now, and how long they take to decide. The holder of an open
   * step is worked out the same way the notification is: the manager of the creator's department, or
   * anyone holding the stage's role at the paper's factory (the top approvers hold it everywhere).
   */
  private async steps(year: number, siteIds: readonly string[] | null): Promise<Map<string, { waiting: number; avgDecisionHours: number | null }>> {
    const r = await this.pool.query(
      `WITH open_step AS (
         SELECT d.id AS document_id, d.site_id, ws.role_code, ws.resolver, dep.manager_user_id
         FROM documents d
         JOIN workflow_steps ws ON ws.workflow_id = d.workflow_id AND ws.step_no = d.current_step
         LEFT JOIN departments dep ON dep.id = d.department_id
         WHERE d.status = 'IN_REVIEW'
           AND d.created_at >= make_timestamptz($1::int, 1, 1, 0, 0, 0) AND d.created_at < make_timestamptz($1::int + 1, 1, 1, 0, 0, 0)
           AND ($2::uuid[] IS NULL OR d.site_id = ANY($2::uuid[]))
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
           AND (r.code IN (${TOP_APPROVER_SQL}) OR EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = o.site_id))
       ), waiting AS (
         SELECT user_id, count(DISTINCT document_id)::int AS waiting FROM holders GROUP BY 1
       ), decided AS (
         SELECT si.assignee_id AS user_id, avg(EXTRACT(EPOCH FROM (si.decided_at - si.assigned_at)) / 3600.0) AS avg_hours
         FROM step_instances si
         JOIN documents d ON d.id = si.document_id
         WHERE si.decided_at IS NOT NULL
           AND d.created_at >= make_timestamptz($1::int, 1, 1, 0, 0, 0) AND d.created_at < make_timestamptz($1::int + 1, 1, 1, 0, 0, 0)
           AND ($2::uuid[] IS NULL OR d.site_id = ANY($2::uuid[]))
         GROUP BY 1
       )
       SELECT COALESCE(w.user_id, dec.user_id) AS user_id, COALESCE(w.waiting, 0) AS waiting, dec.avg_hours
       FROM waiting w FULL JOIN decided dec ON dec.user_id = w.user_id`,
      [year, siteIds],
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

  /** The active accounts the reader may see: the people column of the screen. */
  private async accounts(p: Principal): Promise<
    { userId: string; publicId: string; fullName: string; departmentNameEn: string | null; departmentNameAr: string | null; siteCodes: string[]; siteIds: string[]; departmentSiteId: string | null }[]
  > {
    const vis = visibleSiteIds(p);
    const r = await this.pool.query(
      `SELECT u.id, u.public_id, u.full_name, dep.name_en AS department_name_en, dep.name_ar AS department_name_ar, dep.site_id AS department_site_id,
              COALESCE((SELECT array_agg(us.site_id) FROM user_sites us WHERE us.user_id = u.id), '{}') AS site_ids,
              COALESCE((SELECT array_agg(s.code ORDER BY s.code) FROM user_sites us JOIN sites s ON s.id = us.site_id WHERE us.user_id = u.id), '{}') AS site_codes
       FROM users u
       LEFT JOIN departments dep ON dep.id = u.department_id
       WHERE u.status = 'active'
       ORDER BY u.full_name`,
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
        if (vis === 'all') return true;
        if (u.userId === p.id) return true;
        if (u.siteIds.some((s) => vis.includes(s))) return true;
        return u.departmentSiteId !== null && vis.includes(u.departmentSiteId);
      });
  }
}
