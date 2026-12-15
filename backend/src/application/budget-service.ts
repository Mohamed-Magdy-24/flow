import type pg from 'pg';
import { z } from 'zod';
import { AppError, forbidden, notFound } from '../shared/errors.js';
import { hasSiteAccess, type Principal } from '../domain/authorization.js';
import { can } from '../domain/capabilities.js';
import { BUDGET_HOLDING_STATUSES, PAID_STATUS, chargeRefusal, figures, isLimit, money, type ChargeRefusal } from '../domain/budget.js';
import { DEFAULT_INSTALLATION_CURRENCY } from '../domain/currency.js';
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

/** The paper a budget is asked about: enough of it to know which line it belongs to and what it asks for. */
export interface BudgetPaper {
  id: string;
  departmentId: string | null;
  docTypeId: string;
  amount: string | null;
  currency: string | null;
}

/**
 * The period a budget line covers, read from the paper itself: the fiscal year it was raised in. The
 * same expression decides what the report adds up and what a submit or an approval is judged against,
 * so a paper can never count towards one year on a screen and another on its way in.
 */
const fiscalYear = (column: string): string => `date_part('year', ${column})::int`;

/** The columns a refusal names: the line, what it had left and what the paper asked for. */
interface LineFacts {
  typeCode: string;
  typeNameEn: string;
  typeNameAr: string;
  departmentNameEn: string;
  departmentNameAr: string;
  fiscalYear: number;
  currency: string;
}

/**
 * Department budgets: what each department may spend per document type, and what it has spent or
 * committed. The money comes from the documents themselves, so the numbers can never drift from
 * what is actually on the paper, and the same reading of them refuses a paper that would cross the
 * line at submit and again at every approval.
 */
export class BudgetService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly audit: AuditRepository,
    /** Shown for a department with no budget line yet; a line's own currency is data and wins. */
    private readonly installationCurrency: string = DEFAULT_INSTALLATION_CURRENCY,
  ) {}

  /** Every budget line for one fiscal year, limited to the factories the account can open. */
  async list(p: Principal, fiscalYearNumber: number): Promise<BudgetLine[]> {
    if (!can(p, 'reports.dashboards') && !can(p, 'admin.budgets')) throw forbidden('Budgets are for the finance team');
    const r = await this.pool.query(
      `SELECT dep.id AS department_id, dep.name_en AS department_name_en, dep.name_ar AS department_name_ar, dep.site_id,
              t.id AS doc_type_id, t.code AS type_code, t.name_en AS type_name_en, t.name_ar AS type_name_ar,
              COALESCE(b.allocated, 0) AS allocated,
              COALESCE(b.currency, $4) AS currency,
              COALESCE(SUM(d.amount) FILTER (WHERE d.status = $2), 0) AS paid,
              COALESCE(SUM(d.amount), 0) AS holding
       FROM departments dep
       CROSS JOIN document_types t
       LEFT JOIN department_budgets b ON b.department_id = dep.id AND b.doc_type_id = t.id AND b.fiscal_year = $1
       LEFT JOIN documents d ON d.department_id = dep.id AND d.doc_type_id = t.id
            AND d.status = ANY($3::text[])
            AND ${fiscalYear('d.created_at')} = $1
       WHERE t.enabled AND (t.form_schema ->> 'amountRequired')::boolean IS TRUE
       GROUP BY dep.id, dep.name_en, dep.name_ar, dep.site_id, t.id, t.code, t.name_en, t.name_ar, b.allocated, b.currency
       ORDER BY dep.name_en, t.code`,
      [fiscalYearNumber, PAID_STATUS, BUDGET_HOLDING_STATUSES, this.installationCurrency],
    );
    return r.rows
      .filter((row) => hasSiteAccess(p, row.site_id as string))
      .map((row) => {
        const shown = figures(money(row.allocated), money(row.paid), money(row.holding));
        return {
          departmentId: row.department_id as string,
          departmentNameEn: row.department_name_en as string,
          departmentNameAr: row.department_name_ar as string,
          docTypeId: row.doc_type_id as string,
          typeCode: row.type_code as string,
          typeNameEn: row.type_name_en as string,
          typeNameAr: row.type_name_ar as string,
          fiscalYear: fiscalYearNumber,
          currency: row.currency as string,
          ...shown,
        };
      });
  }

  /**
   * Refuses a paper that would take its department past what is left of its budget for the period.
   *
   * Read inside the caller's transaction, on the row the paper is about to change, so a refused
   * submit writes nothing and a refused approval leaves the paper exactly where it was. The budget
   * line is locked for the length of the transaction: two papers submitted at the same moment are
   * judged one after the other, so the pair can never both slip past a line neither of them fits in.
   * A department with no line for the period, or a line with nothing set aside, is no limit at all.
   */
  async assertAffordable(tx: pg.PoolClient, paper: BudgetPaper): Promise<void> {
    if (!paper.departmentId) return;
    const line = await tx.query(
      `SELECT b.allocated, b.currency, b.fiscal_year,
              dep.name_en AS department_name_en, dep.name_ar AS department_name_ar,
              t.code AS type_code, t.name_en AS type_name_en, t.name_ar AS type_name_ar
       FROM documents d
       JOIN department_budgets b ON b.department_id = d.department_id
                                AND b.doc_type_id = d.doc_type_id
                                AND b.fiscal_year = ${fiscalYear('d.created_at')}
       JOIN departments dep ON dep.id = b.department_id
       JOIN document_types t ON t.id = b.doc_type_id
       WHERE d.id = $1
       FOR UPDATE OF b`,
      [paper.id],
    );
    const row = line.rows[0];
    if (!row) return;
    const allocated = money(row.allocated);
    if (!isLimit(allocated)) return;
    const facts: LineFacts = {
      typeCode: row.type_code as string,
      typeNameEn: row.type_name_en as string,
      typeNameAr: row.type_name_ar as string,
      departmentNameEn: row.department_name_en as string,
      departmentNameAr: row.department_name_ar as string,
      fiscalYear: Number(row.fiscal_year),
      currency: String(row.currency),
    };
    // What the papers already holding this line add up to, the paper being judged left out: it may
    // already be counted, and a paper is never judged against itself.
    const held = await tx.query(
      `SELECT COALESCE(SUM(amount), 0) AS committed
       FROM documents
       WHERE department_id = $1 AND doc_type_id = $2 AND id <> $3
         AND status = ANY($4::text[])
         AND ${fiscalYear('created_at')} = $5`,
      [paper.departmentId, paper.docTypeId, paper.id, BUDGET_HOLDING_STATUSES, facts.fiscalYear],
    );
    const committed = money(held.rows[0].committed);
    const amount = money(paper.amount);
    const refusal = chargeRefusal({ allocated, committed, amount, currency: facts.currency, paperCurrency: paper.currency });
    if (!refusal) return;
    throw this.refuse(refusal, facts, { amount, committed, remaining: money(allocated - committed), paperCurrency: paper.currency });
  }

  /** The refusal a person can act on: which line, what it had left, and what the paper asks for. */
  private refuse(
    reason: ChargeRefusal,
    line: LineFacts,
    request: { amount: number; committed: number; remaining: number; paperCurrency: string | null },
  ): AppError {
    const where = `The ${line.typeCode} budget for ${line.departmentNameEn} in ${line.fiscalYear}`;
    const who = 'A GM, the CFO or the Administrator can raise it';
    const fields: Record<string, string> = {
      budget: reason,
      budgetType: line.typeCode,
      budgetTypeNameEn: line.typeNameEn,
      budgetTypeNameAr: line.typeNameAr,
      budgetYear: String(line.fiscalYear),
      budgetDepartmentEn: line.departmentNameEn,
      budgetDepartmentAr: line.departmentNameAr,
      currency: line.currency,
      amount: request.amount.toFixed(2),
      remaining: request.remaining.toFixed(2),
      ...(request.paperCurrency ? { paperCurrency: request.paperCurrency } : {}),
    };
    if (reason === 'budget_currency') {
      return new AppError(
        'validation_failed',
        `${where} is kept in ${line.currency}, and this paper is in ${request.paperCurrency}. The two amounts cannot be compared: set the paper's currency to ${line.currency}, or keep the budget in ${request.paperCurrency}.`,
        fields,
      );
    }
    return new AppError(
      'validation_failed',
      `${where} has ${request.remaining.toFixed(2)} ${line.currency} left, and this paper asks for ${request.amount.toFixed(2)} ${line.currency}. ${who}, or the amount can be lowered, then the paper is sent again.`,
      fields,
    );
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
