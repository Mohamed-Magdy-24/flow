import type { Principal } from '../authorization.js';
import { evaluateRules } from './evaluate.js';

/** The field the rules engine treats as the paper's amount: it has its own action. */
export const AMOUNT_KEY = 'amount';

/** The paper a field belongs to, so a rule can be about one factory, type or paper. */
export interface FieldScope {
  readonly siteId: string;
  readonly departmentId: string | null;
  readonly documentTypeId: string;
  readonly paperId: string;
}

const now = (): string => new Date().toISOString();

/**
 * The field keys this person may see on this paper. A key that is not here is not returned to them
 * at all: the caller removes it from the payload, the print sheet, the export and the automation
 * body instead of blanking it, so the value is not merely hidden on the screen.
 */
export function visibleFieldKeys(p: Principal, scope: FieldScope, fields: readonly string[]): ReadonlySet<string> {
  const at = now();
  const visible = new Set<string>();
  for (const key of fields) {
    if (evaluateRules(p, { action: 'documents.viewField', resource: { ...scope, name: key }, now: at }, p.rules).allowed) visible.add(key);
  }
  return visible;
}

/** May this person see the amount on this paper? Read wherever the amount would appear. */
export function maySeeAmount(p: Principal, scope: FieldScope): boolean {
  return evaluateRules(p, { action: 'documents.viewAmount', resource: { ...scope, name: AMOUNT_KEY }, now: now() }, p.rules).allowed;
}

/** May this person change this field of this paper? */
export function mayEditField(p: Principal, scope: FieldScope, field: string): boolean {
  return evaluateRules(p, { action: 'documents.editField', resource: { ...scope, name: field }, now: now() }, p.rules).allowed;
}

/** May this person read a paper through the automation engine, with the fields they may see? */
export function mayReadThroughAutomation(p: Principal, scope: FieldScope): boolean {
  return evaluateRules(p, { action: 'automation.read', resource: { ...scope }, now: now() }, p.rules).allowed;
}

/**
 * The payload as this person may see it: the hidden keys are absent, not empty.
 * Used for the API response, the print sheet, the CSV export and the automation body alike.
 */
export function visiblePayload(p: Principal, scope: FieldScope, payload: Record<string, unknown> | null): Record<string, unknown> | null {
  if (payload === null) return null;
  const visible = visibleFieldKeys(p, scope, Object.keys(payload));
  return Object.fromEntries(Object.entries(payload).filter(([key]) => visible.has(key)));
}

/**
 * What the automation engine may carry about a paper: the same field rules as the screen, the API
 * and the print sheet. A hidden field is removed from the body, not blanked, wherever it sits -
 * at the top of the payload, under the document, or inside its fields.
 */
export function automationBody(
  payload: Record<string, unknown>,
  allowed: { visibleFields: ReadonlySet<string>; amountVisible: boolean },
): Record<string, unknown> {
  const strip = (value: unknown): unknown => {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return value;
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (key === 'amount' && !allowed.amountVisible) continue;
      if (key === 'fields' && entry !== null && typeof entry === 'object' && !Array.isArray(entry)) {
        out.fields = Object.fromEntries(Object.entries(entry as Record<string, unknown>).filter(([k]) => allowed.visibleFields.has(k)));
        continue;
      }
      if (key === 'payload' && entry !== null && typeof entry === 'object' && !Array.isArray(entry)) {
        out.payload = Object.fromEntries(Object.entries(entry as Record<string, unknown>).filter(([k]) => allowed.visibleFields.has(k)));
        continue;
      }
      out[key] = strip(entry);
    }
    return out;
  };
  return strip(payload) as Record<string, unknown>;
}
