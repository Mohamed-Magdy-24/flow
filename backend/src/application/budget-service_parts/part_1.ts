import { z } from 'zod';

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

export interface BudgetPaper {
  id: string;
  departmentId: string | null;
  docTypeId: string;
  amount: string | null;
  currency: string | null;
}

export const fiscalYear = (column: string): string => `date_part('year', ${column})::int`;

export interface LineFacts {
  typeCode: string;
  typeNameEn: string;
  typeNameAr: string;
  departmentNameEn: string;
  departmentNameAr: string;
  fiscalYear: number;
  currency: string;
}
