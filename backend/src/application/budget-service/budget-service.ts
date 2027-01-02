import type pg from 'pg';
import { AppError, forbidden, notFound } from '../../shared/errors.js';
import { hasSiteAccess, type Principal } from '../../domain/authorization.js';
import { can } from '../../domain/capabilities.js';
import { BUDGET_HOLDING_STATUSES, PAID_STATUS, chargeRefusal, figures, isLimit, money, type ChargeRefusal } from '../../domain/budget.js';
import { DEFAULT_INSTALLATION_CURRENCY } from '../../domain/currency.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { fiscalYear } from './budget-inputs-and-lines.js';
import type { BudgetLine, LineFacts, BudgetInput, BudgetPaper } from './budget-inputs-and-lines.js';

export class BudgetService {
constructor(
     readonly pool: pg.Pool,
     readonly audit: AuditRepository,
    /** Shown for a department with no budget line yet; a line's own currency is data and wins. */
     readonly installationCurrency: string = DEFAULT_INSTALLATION_CURRENCY,
  ) {}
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
            -- His 17.7: custody on a person is money he settles, not a charge on the line.
            AND d.custody IS NOT TRUE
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
 refuse(
    reason: ChargeRefusal,
    line: LineFacts,
    request: { amount: number; committed: number; remaining: number; paperCurrency: string | null },
  ): AppError {
    const where = `The ${line.typeCode} budget for ${line.departmentNameEn} in ${line.fiscalYear}`;
    const who = 'A GM, the CFO or the Administrator can raise it';
    const fields: {[key: string]: string} = {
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

  assertAffordable(tx: pg.PoolClient, paper: BudgetPaper): Promise<void> { return __BudgetService_assertAffordable.call(this, tx, paper); }
}


export const __BudgetService_assertAffordable: BudgetService['assertAffordable'] = async function(this: BudgetService, tx: pg.PoolClient, paper: BudgetPaper) {
    if (!paper.departmentId) return;
    const line = await tx.query(
      `SELECT b.allocated, b.currency, b.fiscal_year, d.custody,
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
    // A custody paper never charges the line, so there is nothing to judge it against.
    if (row.custody === true) return;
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
         AND custody IS NOT TRUE
         AND ${fiscalYear('created_at')} = $5`,
      [paper.departmentId, paper.docTypeId, paper.id, BUDGET_HOLDING_STATUSES, facts.fiscalYear],
    );
    const committed = money(held.rows[0].committed);
    const amount = money(paper.amount);
    const refusal = chargeRefusal({ allocated, committed, amount, currency: facts.currency, paperCurrency: paper.currency });
    if (!refusal) return;
    throw this.refuse(refusal, facts, { amount, committed, remaining: money(allocated - committed), paperCurrency: paper.currency });
  };
