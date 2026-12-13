/**
 * A true/false branch on a node. The condition is data the GM and CFO set on the node, so no rule
 * about amounts or fields is written in the source.
 */
export interface CycleCondition {
  /** 'amount' reads the paper's amount; anything else reads that field of the paper's own form. */
  field: string;
  op: 'gt' | 'gte' | 'lt' | 'lte' | 'eq' | 'neq' | 'contains';
  value: string;
}

export type Branch = 'true' | 'false';

const numberOf = (value: unknown): number | null => {
  const n = typeof value === 'number' ? value : Number(String(value ?? '').replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
};

const textOf = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

/** Evaluates a condition against the paper. A condition that cannot be read is false, never a pass. */
export function evaluateCondition(condition: CycleCondition | null | undefined, paper: { amount: string | null; payload: Record<string, unknown> }): boolean {
  if (!condition) return true;
  const raw = condition.field === 'amount' ? paper.amount : paper.payload[condition.field];
  if (condition.op === 'contains') return textOf(raw).toLowerCase().includes(condition.value.toLowerCase());
  if (condition.op === 'eq' || condition.op === 'neq') {
    const equal = textOf(raw).toLowerCase() === condition.value.toLowerCase();
    return condition.op === 'eq' ? equal : !equal;
  }
  const left = numberOf(raw);
  const right = numberOf(condition.value);
  if (left === null || right === null) return false;
  switch (condition.op) {
    case 'gt':
      return left > right;
    case 'gte':
      return left >= right;
    case 'lt':
      return left < right;
    case 'lte':
      return left <= right;
    default:
      return false;
  }
}
