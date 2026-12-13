import type pg from 'pg';
import { z } from 'zod';
import { forbidden, notFound } from '../shared/errors.js';
import { hasSiteAccess, type Principal } from '../domain/authorization.js';
import { can } from '../domain/capabilities.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import { withTransaction } from '../infrastructure/db/pool.js';

/** One department's budget for one document type in one fiscal year, with what it has used. */
export interface BudgetLine {
  departmentId: string;
  departmentNameEn: string;
  departmentNameAr: string;
  docTypeId: string;
  typeCode: string;
  typeNameEn: string;
  typeNameAr: string;
  fiscalYear: number;
  currency: string;
  /** What the CFO set aside. */
  allocated: number;
  /** Approved and paid: the money has gone out. */
  spent: number;
  /** Raised and still moving through its cycle, or approved and not yet paid: already spoken for. */
  consumed: number;
  /** Allocated less spent less consumed. Negative means the department is over its budget. */
  remaining: number;
}

export const budgetInput = z
  .object({
    departmentId: z.string().uuid(),
    docTypeId: z.string().uuid(),
    fiscalYear: z.number().int().min(2000).max(2100),
    allocated: z.number().min(0).max(1_000_000_000_000),
    currency: z.string().trim().length(3).toUpperCase(),
  })
  .strict();

export type BudgetInput = z.infer<typeof budgetInput>;

const money = (value: unknown): number => Math.round(Number(value ?? 0) * 100) / 100;

/**
 * Department budgets: what each department may spend per document type, and what it has spent or
 * committed. The money comes from the documents themselves, so the numbers can never drift from
 * what is actually on the paper.
 */
export class BudgetService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly audit: AuditRepository,
  ) {}

  /** Every budget line for one fiscal year, limited to the factories the account can open. */
  async list(p: Principal, fiscalYear: number): Promise<BudgetLine[]> {
    if (!can(p, 'reports.dashboards') && !can(p, 'admin.budgets')) throw forbidden('Budgets are for the finance team');
    const r = await this.pool.query(
      `SELECT dep.id AS department_id, dep.name_en AS department_name_en, dep.name_ar AS department_name_ar, dep.site_id,
              t.id AS doc_type_id, t.code AS type_code, t.name_en AS type_name_en, t.name_ar AS type_name_ar,
              COALESCE(b.allocated, 0) AS allocated,
              COALESCE(b.currency, 'EGP') AS currency,
              COALESCE(SUM(d.amount) FILTER (WHERE d.status = 'PAID'), 0) AS spent,
              COALESCE(SUM(d.amount) FILTER (WHERE d.status <> 'PAID'), 0) AS consumed
       FROM departments dep
       CROSS JOIN document_types t
       LEFT JOIN department_budgets b ON b.department_id = dep.id AND b.doc_type_id = t.id AND b.fiscal_year = $1
       LEFT JOIN documents d ON d.department_id = dep.id AND d.doc_type_id = t.id
            AND d.status IN ('IN_REVIEW', 'RETURNED', 'RETURNED_TO_ADMIN', 'AT_PURCHASING', 'APPROVED', 'PAID')
            AND date_part('year', d.created_at) = $1
       WHERE t.enabled AND (t.form_schema ->> 'amountRequired')::boolean IS TRUE
       GROUP BY dep.id, dep.name_en, dep.name_ar, dep.site_id, t.id, t.code, t.name_en, t.name_ar, b.allocated, b.currency
       ORDER BY dep.name_en, t.code`,
      [fiscalYear],
    );
    return r.rows
      .filter((row) => hasSiteAccess(p, row.site_id as string))
      .map((row) => {
        const allocated = money(row.allocated);
        const spent = money(row.spent);
        const consumed = money(row.consumed);
        return {
          departmentId: row.department_id as string,
          departmentNameEn: row.department_name_en as string,
          departmentNameAr: row.department_name_ar as string,
          docTypeId: row.doc_type_id as string,
          typeCode: row.type_code as string,
          typeNameEn: row.type_name_en as string,
          typeNameAr: row.type_name_ar as string,
          fiscalYear,
          currency: row.currency as string,
          allocated,
          spent,
          consumed,
          remaining: money(allocated - spent - consumed),
        };
      });
  }

  /** The CFO or GM sets what a department may spend on one type for the year. */
  async set(p: Principal, input: BudgetInput): Promise<void> {
    if (!can(p, 'admin.budgets')) throw forbidden('Only the CFO or GM sets a department budget');
    await withTransaction(this.pool, async (tx) => {
      const dep = await tx.query('SELECT id, site_id FROM departments WHERE id = $1', [input.departmentId]);
      if (dep.rowCount === 0) throw notFound('Department not found');
      if (!hasSiteAccess(p, dep.rows[0].site_id as string)) throw forbidden('No access to that factory');
      const type = await tx.query('SELECT id FROM document_types WHERE id = $1', [input.docTypeId]);
      if (type.rowCount === 0) throw notFound('Document type not found');
      const before = await tx.query('SELECT allocated, currency FROM department_budgets WHERE department_id = $1 AND doc_type_id = $2 AND fiscal_year = $3', [
        input.departmentId,
        input.docTypeId,
        input.fiscalYear,
      ]);
      await tx.query(
        `INSERT INTO department_budgets (department_id, doc_type_id, fiscal_year, allocated, currency, updated_by)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (department_id, doc_type_id, fiscal_year)
         DO UPDATE SET allocated = EXCLUDED.allocated, currency = EXCLUDED.currency, updated_by = EXCLUDED.updated_by, updated_at = now()`,
        [input.departmentId, input.docTypeId, input.fiscalYear, input.allocated, input.currency, p.id],
      );
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'department_budget',
        entityId: input.departmentId,
        action: 'set_budget',
        before: before.rowCount === 0 ? null : { docTypeId: input.docTypeId, fiscalYear: input.fiscalYear, allocated: money(before.rows[0].allocated), currency: before.rows[0].currency },
        after: { docTypeId: input.docTypeId, fiscalYear: input.fiscalYear, allocated: input.allocated, currency: input.currency },
      });
    });
  }
}
