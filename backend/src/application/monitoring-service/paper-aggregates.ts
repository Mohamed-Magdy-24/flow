import { z } from 'zod';
import { MonitoringService } from './monitoring-service.js';

export const __MonitoringService_papers: MonitoringService['papers'] = async function(this: MonitoringService, year: number, siteIds: readonly string[] | null, deptIds: readonly string[] | null = null, window: MonthWindow | undefined = undefined) {
    const bounds = monthBounds(window, 4);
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
         AND ($3::uuid[] IS NULL OR d.department_id = ANY($3::uuid[]))${bounds.sql}
       GROUP BY 1, 2, 3, 4, 5, 6`,
      [year, siteIds, deptIds, ...bounds.values],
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
  };

export interface MoneyTotals {
  currency: string;
  raised: number;
  withdrawn: number;
  paid: number;
  purchasing: number;
}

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

/** The four things the screen measures. */
export type Measure = 'raised' | 'withdrawn' | 'paid' | 'purchasing';

/** One paper behind a measure: enough to recognise it and open it. */
export interface MeasurePaper {
  id: string;
  number: string | null;
  typeCode: string;
  typeNameEn: string;
  typeNameAr: string;
  status: string;
  amount: string;
  currency: string;
  createdAt: string;
  personName: string;
  personId: string;
}

/**
 * His words: "filters beyond year only". The year stays the page's window and a month range narrows
 * inside it, so a person can ask for March to June without inventing a second report.
 */
export interface MonthWindow {
  fromMonth?: number | undefined;
  toMonth?: number | undefined;
}

/** The two SQL fragments a window adds, and the values they read. */
export function monthBounds(w: MonthWindow | undefined, first: number): { sql: string; values: (number | null)[] } {
  return {
    sql: ` AND ($${first}::int IS NULL OR EXTRACT(MONTH FROM d.created_at) >= $${first})
           AND ($${first + 1}::int IS NULL OR EXTRACT(MONTH FROM d.created_at) <= $${first + 1})`,
    values: [w?.fromMonth ?? null, w?.toMonth ?? null],
  };
}

const month = z.coerce.number().int().min(1).max(12);
export const monitoringQuery = z
  .object({
    year: z.coerce.number().int().min(2000).max(2100).default(() => new Date().getFullYear()),
    fromMonth: month.optional(),
    toMonth: month.optional(),
  })
  .refine((q) => q.fromMonth === undefined || q.toMonth === undefined || q.fromMonth <= q.toMonth,
    { message: 'The first month is after the last month', path: ['fromMonth'] })
  .strict();

export const money = (value: unknown): number => Math.round(Number(value ?? 0) * 100) / 100;

export const emptyCounts = (): PaperCounts => ({ raised: 0, withdrawn: 0, paid: 0, purchasing: 0, withoutAmount: 0 });

export const addCounts = (into: PaperCounts, from: PaperCounts): void => {
  into.raised += from.raised;
  into.withdrawn += from.withdrawn;
  into.paid += from.paid;
  into.purchasing += from.purchasing;
  into.withoutAmount += from.withoutAmount;
};

export const emptyMoney = (currency: string): MoneyTotals => ({ currency, raised: 0, withdrawn: 0, paid: 0, purchasing: 0 });

export const addMoney = (into: MoneyTotals, from: MoneyTotals): void => {
  into.raised = money(into.raised + from.raised);
  into.withdrawn = money(into.withdrawn + from.withdrawn);
  into.paid = money(into.paid + from.paid);
  into.purchasing = money(into.purchasing + from.purchasing);
};

export const mergeMoney = (into: Map<string, MoneyTotals>, from: MoneyTotals): void => {
  const existing = into.get(from.currency) ?? emptyMoney(from.currency);
  addMoney(existing, from);
  into.set(from.currency, existing);
};

export const moneyList = (byCurrency: Map<string, MoneyTotals>): MoneyTotals[] => [...byCurrency.values()].sort((a, b) => a.currency.localeCompare(b.currency));
