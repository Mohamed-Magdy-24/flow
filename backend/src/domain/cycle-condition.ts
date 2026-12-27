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

export const CONDITION_OPS: readonly CycleCondition['op'][] = ['gt', 'gte', 'lt', 'lte', 'eq', 'neq', 'contains'];

/** A stored condition the engine can trust, or null when the canvas saved something unreadable. */
export function parseCondition(raw: unknown): CycleCondition | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const c = raw as {[key: string]: unknown};
  const keys = Object.keys(c).sort();
  if (keys.join(',') !== 'field,op,value') return null;
  if (typeof c.field !== 'string' || !/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(c.field.trim())) return null;
  if (typeof c.op !== 'string' || !CONDITION_OPS.includes(c.op as CycleCondition['op'])) return null;
  if (typeof c.value !== 'string' || c.value.trim() === '' || c.value.length > 200) return null;
  const condition = { field: c.field.trim(), op: c.op as CycleCondition['op'], value: c.value.trim() };
  if (['gt', 'gte', 'lt', 'lte'].includes(condition.op) && numberOf(condition.value) === null) return null;
  return condition;
}

const numberOf = (value: unknown): number | null => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const text = value.trim().replace(/,/g, '');
  if (text === '') return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
};

const textOf = (value: unknown): string | null =>
  value === null || value === undefined || typeof value === 'object' ? null : String(value).trim();

/**
 * Evaluates a condition against the paper. A condition that cannot be read — missing field, empty
 * value, non-numeric amount — is false on every operator, never a pass: `neq` on a field the paper
 * does not carry must not quietly send it down the true side.
 */
export function evaluateCondition(condition: CycleCondition | null | undefined, paper: { amount: string | null; payload: {[key: string]: unknown} }): boolean {
  if (!condition) return true;
  const parsed = parseCondition(condition);
  if (!parsed) return false;
  const raw = parsed.field === 'amount' ? paper.amount : paper.payload[parsed.field];
  const text = textOf(raw);
  if (text === null || text === '') return false;
  if (parsed.op === 'contains') return text.toLowerCase().includes(parsed.value.toLowerCase());
  if (parsed.op === 'eq' || parsed.op === 'neq') {
    const left = numberOf(text);
    const right = numberOf(parsed.value);
    const equal = left !== null && right !== null ? left === right : text.toLowerCase() === parsed.value.toLowerCase();
    return parsed.op === 'eq' ? equal : !equal;
  }
  const left = numberOf(text);
  const right = numberOf(parsed.value);
  if (left === null || right === null) return false;
  switch (parsed.op) {
    case 'gt': return left > right;
    case 'gte': return left >= right;
    case 'lt': return left < right;
    case 'lte': return left <= right;
    default: return false;
  }
}
