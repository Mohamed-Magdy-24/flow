import '../access-rules.css';
import { NO_VALUE_OPS } from './ruleCatalog';
import { termsOf } from './TermsOf';

export function describeCondition(condition: unknown, t: (key: string) => string, midSentence = false): string {
  const draft = termsOf(condition);
  const joiner = draft.mode === 'any' ? ' or ' : ' and ';
  return draft.terms
    .map((term) => {
      const label = t(`rules.fact.${term.fact}`);
      const fact = midSentence ? label.charAt(0).toLowerCase() + label.slice(1) : label;
      const op = t(`rules.op.${term.op}`);
      return NO_VALUE_OPS.has(term.op) ? `${fact} ${op}` : `${fact} ${op} ${term.value}`;
    })
    .join(joiner);
}
