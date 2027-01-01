/**
 * A refused rule names the part of the rule it refused: `action`, or `subject.userId` for a value
 * inside it. The dialog lists each refused part under the name that part has on screen, so a person
 * fixes the one thing instead of re-reading the whole rule. A part with no name of its own keeps its
 * path rather than disappearing.
 */
const PART_KEYS: { [part: string]: string } = {
  subject: 'rules.field.subject',
  action: 'rules.field.action',
  resource: 'rules.field.resource',
  condition: 'rules.condition.title',
  effect: 'rules.field.effect',
  hardDeny: 'rules.field.effect',
  priority: 'rules.field.priority',
  expiresAt: 'rules.field.expiry',
  note: 'rules.field.note',
};

export interface RuleRefusalRow { path: string; label: string; reason: string }

export function ruleRefusalRows(
  sentences: { [path: string]: string },
  labelOf: (key: string, fallback: string) => string,
): RuleRefusalRow[] {
  const rows: RuleRefusalRow[] = [];
  for (const [path, reason] of Object.entries(sentences)) {
    if (path === 'reason' || path === '_') continue;
    const part = path.split('.')[0] as string;
    const key = PART_KEYS[part];
    rows.push({ path, label: key ? labelOf(key, part) : path, reason });
  }
  return rows;
}
