import type { Condition } from './automation-definition.js';

/**
 * The values a run can look at: the paper as it was when the trigger fired, what the trigger carried,
 * what the event carried, and the values the run itself keeps. Pure data, so a log can show exactly
 * what a condition saw.
 */
export interface AutomationContext {
  readonly paper?: {
    readonly id?: string | null;
    readonly number?: string | null;
    readonly amount?: string | null;
    readonly currency?: string | null;
    readonly status?: string | null;
    readonly step?: number | null;
    readonly typeCode?: string | null;
    readonly siteId?: string | null;
    readonly departmentId?: string | null;
    readonly creatorId?: string | null;
    readonly summary?: string | null;
    readonly fields?: Record<string, unknown>;
  };
  readonly trigger?: Record<string, unknown>;
  readonly event?: Record<string, unknown>;
  readonly run?: { readonly vars?: Record<string, unknown> };
}

/** Reads one `a.b.c` reference, or undefined when the path does not exist. */
export function resolvePath(context: AutomationContext, path: string): unknown {
  if (path.startsWith('paper.field.')) return context.paper?.fields?.[path.slice('paper.field.'.length)];
  const parts = path.split('.');
  let current: unknown = context;
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    if (typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

const numberOf = (value: unknown): number | null => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const cleaned = String(value ?? '').replace(/,/g, '').trim();
  if (cleaned === '') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
};

const listOf = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.map((v) => text(v));
  return text(value)
    .split(',')
    .map((v) => v.trim())
    .filter((v) => v !== '');
};

/**
 * Evaluates a composed condition. A reference that cannot be read is false, never a pass: an
 * automation must not act because a value was missing.
 */
export function evaluateCondition(condition: Condition | null | undefined, context: AutomationContext): boolean {
  if (!condition) return true;
  if ('op' in condition && condition.op === 'not') return !evaluateCondition(condition.item, context);
  if ('op' in condition) {
    const results = condition.items.map((item) => evaluateCondition(item, context));
    return condition.op === 'and' ? results.every(Boolean) : results.some(Boolean);
  }
  const left = resolvePath(context, condition.field);
  switch (condition.cmp) {
    case 'empty':
      return text(left).trim() === '';
    case 'notEmpty':
      return text(left).trim() !== '';
    case 'contains':
      return text(left).toLowerCase().includes(text(condition.value).toLowerCase());
    case 'in':
      return listOf(condition.value).some((candidate) => candidate.toLowerCase() === text(left).toLowerCase());
    case 'eq':
      return text(left).toLowerCase() === text(condition.value).toLowerCase();
    case 'neq':
      return text(left).toLowerCase() !== text(condition.value).toLowerCase();
    case 'gt':
    case 'gte':
    case 'lt':
    case 'lte': {
      const a = numberOf(left);
      const b = numberOf(condition.value);
      if (a === null || b === null) return false;
      if (condition.cmp === 'gt') return a > b;
      if (condition.cmp === 'gte') return a >= b;
      if (condition.cmp === 'lt') return a < b;
      return a <= b;
    }
    default:
      return false;
  }
}

/** Fills {{path}} in a text from the run's values, leaving an unknown path empty. */
export function renderText(template: string, context: AutomationContext): string {
  return template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_m, path: string) => {
    const value = resolvePath(context, path as string);
    return value === null || value === undefined ? '' : String(value);
  });
}

/**
 * The keys a JSON body would have carried but did not, because the value behind them was not there -
 * a rule hid it from the account the workflow acts as, or the run never held it. Named so the record
 * can say "this step sent three fields instead of four" without pretending it was an error.
 */
export function droppedTemplateKeys(template: string, context: AutomationContext): string[] {
  const dropped: string[] = [];
  for (const match of template.matchAll(/"([A-Za-z0-9_]+)"\s*:\s*"\{\{\s*([\w.]+)\s*\}\}"/g)) {
    const [, key, path] = match;
    const value = resolvePath(context, path as string);
    if (key && (value === null || value === undefined)) dropped.push(key);
  }
  return dropped;
}

/**
 * Fills {{path}} in a text, putting a marker where the run does not hold the value, and naming the
 * fields it had to mark. A notification that names a hidden field says "Amount: not shared" rather than
 * "Amount: ", which reads as a broken message and sends the reader to ask someone.
 */
export function renderTextMarking(
  template: string,
  context: AutomationContext,
  marker: string,
): { text: string; missing: string[] } {
  const missing = new Set<string>();
  const text = template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_m, path: string) => {
    const value = resolvePath(context, path);
    if (value === null || value === undefined) {
      missing.add(path.split('.').pop() ?? path);
      return marker;
    }
    return String(value);
  });
  return { text, missing: [...missing] };
}

/**
 * Fills {{path}} inside a JSON document, keeping numbers and booleans typed when the whole value is one.
 *
 * A key whose whole value is one {{path}} the run does not hold is removed rather than sent empty: when
 * a rule hides a field from the account the workflow acts as, the field has to be absent from what
 * leaves, not blanked in place, so nothing downstream reads an empty string as "no amount".
 */
export function renderJson(template: string, context: AutomationContext): Record<string, unknown> {
  const filled = renderText(template, context);
  try {
    const parsed = JSON.parse(filled) as unknown;
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return { value: parsed };
    const body = { ...(parsed as Record<string, unknown>) };
    for (const match of template.matchAll(/"([A-Za-z0-9_]+)"\s*:\s*"\{\{\s*([\w.]+)\s*\}\}"/g)) {
      const [, key, path] = match;
      const value = resolvePath(context, path as string);
      if (key && (value === null || value === undefined)) delete body[key];
    }
    return body;
  } catch {
    return { raw: filled };
  }
}
