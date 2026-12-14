/**
 * Department budgets as a limit, not a report.
 *
 * A budget line covers one department, one document type and one fiscal year. A paper holds part of
 * that line from the moment it is accepted into its cycle until it is cancelled: spent once it is
 * paid, consumed while it is still moving. The figures a screen shows and the decision a submit or an
 * approval makes are both read from the definitions here, so the report can never describe a limit the
 * paper path does not enforce, and the two can never disagree about which papers count.
 */

/**
 * The statuses in which a paper holds part of its department's budget: it was accepted into a cycle
 * and has not been cancelled. A draft holds nothing, because it has not been accepted; a cancelled
 * paper releases what it held.
 */
export const BUDGET_HOLDING_STATUSES: readonly string[] = [
  'IN_REVIEW',
  'RETURNED',
  'RETURNED_TO_ADMIN',
  'AT_PURCHASING',
  'APPROVED',
  'PAID',
];

/** Paid: the money has gone out. Everything else that holds budget is still spoken for. */
export const PAID_STATUS = 'PAID';

/** Money as the database keeps it: two places, and never a float artefact in a figure a person reads. */
export const money = (value: unknown): number => Math.round(Number(value ?? 0) * 100) / 100;

export interface BudgetFigures {
  /** What was set aside. */
  allocated: number;
  /** Paid: the money has gone out. */
  spent: number;
  /** Accepted and not yet paid: already spoken for. */
  consumed: number;
  /** Allocated less spent less consumed. Negative means the department is over its line. */
  remaining: number;
}

/**
 * The four figures of one line. They are derived, never stored: spent and consumed are read from the
 * papers that hold the line, and remaining follows from them, so the three can never drift apart.
 */
export function figures(allocated: number, paid: number, holding: number): BudgetFigures {
  const set = money(allocated);
  const spent = money(paid);
  const consumed = money(money(holding) - spent);
  return { allocated: set, spent, consumed, remaining: money(set - spent - consumed) };
}

/** Whether a line with this allocation is a limit at all. Nothing set aside is no limit. */
export function isLimit(allocated: number): boolean {
  return money(allocated) > 0;
}

/** Whether a paper of this amount fits in what the line has left. */
export function fits(allocated: number, committed: number, amount: number): boolean {
  if (!isLimit(allocated)) return true;
  return money(money(committed) + money(amount)) <= money(allocated);
}

/** Why a paper cannot be charged to a line: it would cross the limit, or the two amounts are in different currencies. */
export type ChargeRefusal = 'over_budget' | 'budget_currency';

export interface ChargeInput {
  /** What the line has set aside. Zero means the line is not a limit. */
  allocated: number;
  /** What the papers already holding the line add up to, excluding the paper being judged. */
  committed: number;
  /** What the paper asks for now. */
  amount: number;
  /** The line's currency. */
  currency: string;
  /** The paper's currency, when it carries one. */
  paperCurrency: string | null;
}

/**
 * The reason a paper cannot be charged to a budget line, or null when it can. An amount in another
 * currency cannot be compared with the line, so it is refused rather than passed: a limit that a
 * currency switch walks around is not a limit.
 */
export function chargeRefusal(input: ChargeInput): ChargeRefusal | null {
  const paper = (input.paperCurrency ?? '').trim().toUpperCase();
  const line = (input.currency ?? '').trim().toUpperCase();
  if (paper && line && paper !== line) return 'budget_currency';
  if (!fits(input.allocated, input.committed, input.amount)) return 'over_budget';
  return null;
}
