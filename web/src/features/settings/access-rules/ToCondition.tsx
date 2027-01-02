import type { RuleCondition } from '../../../shared/api/types';
import '../access-rules.css';
import { NO_VALUE_OPS } from './ruleCatalog';
import { LIST_OPS } from './ruleCatalog';
import { ConditionDraft } from './ruleDraft';

export function toCondition(draft: ConditionDraft): RuleCondition | null {
  const leaves = draft.terms
    .filter((t) => t.fact && t.op)
    .map((t) => {
      if (NO_VALUE_OPS.has(t.op)) return { fact: t.fact, op: t.op };
      const numeric = t.fact === 'paper.amount' || t.fact === 'paper.step';
      if (LIST_OPS.has(t.op)) {
        const parts = t.value.split(',').map((v) => v.trim()).filter(Boolean);
        return { fact: t.fact, op: t.op, value: numeric ? parts.map(Number) : parts };
      }
      return { fact: t.fact, op: t.op, value: numeric && t.value !== '' ? Number(t.value) : t.value };
    });
  if (leaves.length === 0) return null;
  if (leaves.length === 1) return leaves[0] as RuleCondition;
  return draft.mode === 'any' ? { any: leaves as RuleCondition[] } : { all: leaves as RuleCondition[] };
}
