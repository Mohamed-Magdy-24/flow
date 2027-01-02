import '../access-rules.css';
import { ConditionDraft } from './ruleDraft';
import { emptyCondition } from './ruleDraft';

export function termsOf(condition: unknown): ConditionDraft {
  if (!condition || typeof condition !== 'object') return emptyCondition();
  const c = condition as {[key: string]: unknown};
  const mode: 'all' | 'any' = Array.isArray(c.any) ? 'any' : 'all';
  const list = (Array.isArray(c.all) ? c.all : Array.isArray(c.any) ? c.any : [c]) as {[key: string]: unknown}[];
  const terms = list
    .filter((t) => typeof t.fact === 'string')
    .map((t) => ({ fact: String(t.fact), op: String(t.op ?? 'eq'), value: Array.isArray(t.value) ? t.value.join(', ') : t.value === undefined ? '' : String(t.value) }));
  return { mode, terms };
}
