import type { Principal } from '../authorization.js';
import { forbidden, type AppError } from '../../shared/errors.js';
import type { PaperFacts } from './condition.js';
import { evaluateRules, type AccessDecision, type AccessRequest } from './evaluate.js';

/** The field the rules engine treats as the paper's amount: it has its own action. */
export const AMOUNT_KEY = 'amount';

/** The paper a field belongs to, so a rule can be about one factory, type or paper. */
export interface FieldScope {
  readonly siteId: string;
  readonly departmentId: string | null;
  readonly documentTypeId: string;
  readonly paperId: string;
  /**
   * The paper's own values, when the caller holds them. A field rule may carry a condition on the
   * amount, the status, the stage or who wrote the paper, and a condition cannot be read without them:
   * left out, a conditional deny would never match and the field would leak.
   */
  readonly paper?: PaperFacts | null;
}

const now = (): string => new Date().toISOString();

/** One question about one field of one paper, with the paper carried so a condition can be read. */
const fieldRequest = (scope: FieldScope, action: string, name?: string): AccessRequest => ({
  action,
  resource: {
    siteId: scope.siteId,
    departmentId: scope.departmentId,
    documentTypeId: scope.documentTypeId,
    paperId: scope.paperId,
    ...(name === undefined ? {} : { name }),
  },
  paper: scope.paper ?? null,
  now: now(),
});

const decide = (p: Principal, scope: FieldScope, action: string, name?: string): AccessDecision =>
  evaluateRules(p, fieldRequest(scope, action, name), p.rules);

/**
 * The field keys this person may see on this paper. A key that is not here is not returned to them
 * at all: the caller removes it from the payload, the print sheet, the export and the automation
 * body instead of blanking it, so the value is not merely hidden on the screen.
 */
export function visibleFieldKeys(p: Principal, scope: FieldScope, fields: readonly string[]): ReadonlySet<string> {
  const visible = new Set<string>();
  for (const key of fields) {
    if (decide(p, scope, 'documents.viewField', key).allowed) visible.add(key);
  }
  return visible;
}

/**
 * The keys this person is not given, by name, so a reader can see that a field was withheld rather than
 * discover a gap. The same list an automation run records for the body it sent: a smaller paper says
 * what it left out.
 */
export function fieldsLeftOut(p: Principal, scope: FieldScope, fields: readonly string[]): string[] {
  const visible = visibleFieldKeys(p, scope, fields);
  return [...new Set(fields)].filter((key) => !visible.has(key)).sort();
}

/** May this person see the amount on this paper? Read wherever the amount would appear. */
export function maySeeAmount(p: Principal, scope: FieldScope): boolean {
  return decide(p, scope, 'documents.viewAmount', AMOUNT_KEY).allowed;
}

/** May this person change this field of this paper? */
export function mayEditField(p: Principal, scope: FieldScope, field: string): boolean {
  return decide(p, scope, 'documents.editField', field).allowed;
}

/**
 * The refusal an edit to a field gets, naming the field and the rule that refused it. Null when the
 * edit is allowed, so a caller can collect the first refusal and stop.
 */
export function fieldEditRefusal(p: Principal, scope: FieldScope, field: string): AppError | null {
  const decision = decide(p, scope, 'documents.editField', field);
  if (decision.allowed) return null;
  return forbidden(`The field '${field}' cannot be set by this account`, decision.decidedBy?.code, decision.reason);
}

/**
 * Refuse a write that sets any field this person may not set. Read wherever a paper's values are
 * written - a draft, an edit, a submit that carries what the draft already holds, an inbound
 * integration payload - so a field a rule forbids cannot be set by walking around the screen.
 */
export function assertFieldsEditable(p: Principal, scope: FieldScope, fields: readonly string[]): void {
  for (const key of fields) {
    const refusal = fieldEditRefusal(p, scope, key);
    if (refusal) throw refusal;
  }
}

/** May this person read a paper through the automation engine, with the fields they may see? */
export function mayReadThroughAutomation(p: Principal, scope: FieldScope): boolean {
  return decide(p, scope, 'automation.read').allowed;
}

/**
 * The payload as this person may see it: the hidden keys are absent, not empty.
 * Used for the API response, the print sheet, the CSV export and the automation body alike.
 */
export function visiblePayload(p: Principal, scope: FieldScope, payload: {[key: string]: unknown} | null): {[key: string]: unknown} | null {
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
  payload: {[key: string]: unknown},
  allowed: { visibleFields: ReadonlySet<string>; amountVisible: boolean },
): {[key: string]: unknown} {
  const strip = (value: unknown): unknown => {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return value;
    const out: {[key: string]: unknown} = {};
    for (const [key, entry] of Object.entries(value as {[key: string]: unknown})) {
      if (key === 'amount' && !allowed.amountVisible) continue;
      if (key === 'fields' && entry !== null && typeof entry === 'object' && !Array.isArray(entry)) {
        out.fields = Object.fromEntries(Object.entries(entry as {[key: string]: unknown}).filter(([k]) => allowed.visibleFields.has(k)));
        continue;
      }
      if (key === 'payload' && entry !== null && typeof entry === 'object' && !Array.isArray(entry)) {
        out.payload = Object.fromEntries(Object.entries(entry as {[key: string]: unknown}).filter(([k]) => allowed.visibleFields.has(k)));
        continue;
      }
      out[key] = strip(entry);
    }
    return out;
  };
  return strip(payload) as {[key: string]: unknown};
}
