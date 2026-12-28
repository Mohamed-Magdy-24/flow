import { DocumentStatus } from './document-state.js';
import { invalid } from '../shared/errors.js';

/**
 * The status list a document type shows to everyone. It is built from the type's own cycle
 * (a draft, one status per stage) plus the states a document can end in, and the CFO or GM
 * renames and reorders it. A document's current status is read from this list, so nobody has
 * to work out where a paper stands from the stage number.
 */
export type StatusKind = 'draft' | 'stage' | 'returned' | 'returned_to_admin' | 'at_purchasing' | 'approved' | 'paid' | 'cancelled';

export interface StatusDefinition {
  readonly code: string;
  readonly kind: StatusKind;
  readonly stepNo: number | null;
}

export interface StatusEntry extends StatusDefinition {
  readonly nameEn: string | null;
  readonly nameAr: string | null;
  readonly seq: number;
}

/** States every document type has, in the order they are shown before anyone reorders them. */
const LIFECYCLE: readonly { code: string; kind: StatusKind }[] = [
  { code: 'RETURNED', kind: 'returned' },
  { code: 'RETURNED_TO_ADMIN', kind: 'returned_to_admin' },
  { code: 'AT_PURCHASING', kind: 'at_purchasing' },
  { code: 'APPROVED', kind: 'approved' },
  { code: 'PAID', kind: 'paid' },
  { code: 'CANCELLED', kind: 'cancelled' },
];

export const stageStatusCode = (stepNo: number): string => `STAGE_${stepNo}`;

/**
 * The words a status is printed with when the type's own list carries no name. They live here, in the
 * domain that owns the codes, so the sheet, the PDF and the screen read one list: the web dictionary
 * repeats them only because a browser cannot import this file, and a test holds the two together.
 */
export const STATUS_NAMES: { readonly [code: string]: { en: string; ar: string } } = {
  DRAFT: { en: 'Draft', ar: 'مسودة' },
  IN_REVIEW: { en: 'In review', ar: 'قيد المراجعة' },
  AT_PURCHASING: { en: 'At purchasing', ar: 'لدى المشتريات' },
  RETURNED_TO_ADMIN: { en: 'Returned to Accounts Admin', ar: 'مُرتجع إلى أدمن الحسابات' },
  RETURNED: { en: 'Returned', ar: 'مُرتجع' },
  APPROVED: { en: 'Approved', ar: 'معتمد' },
  PAID: { en: 'Paid', ar: 'مدفوع' },
  CANCELLED: { en: 'Cancelled', ar: 'ملغي' },
};

/**
 * The words a status is seeded with, so a fresh install prints words instead of a number. A stage reads
 * as the review it is; every other code reads as its own name. A code this list does not know is seeded
 * with no name at all, which leaves it to the synthesised fallback rather than giving it wrong words.
 */
export function seededStatusName(code: string, lang: 'en' | 'ar'): string | null {
  if (/^STAGE_\d+$/.test(code)) return lang === 'ar' ? 'قيد المراجعة' : 'In review';
  return STATUS_NAMES[code]?.[lang] ?? null;
}

/**
 * The words a status is printed with when nobody has named it: the same list for the sheet and the PDF,
 * so the two artifacts cannot describe one paper two ways. A stage falls back to its number, which is
 * honest - it says there is no name - and a code with nothing behind it prints as itself.
 */
export function statusWords(code: string, lang: 'en' | 'ar'): string {
  const stage = /^STAGE_(\d+)$/.exec(code);
  const names = STATUS_NAMES[code] ?? (stage ? { en: `Stage ${stage[1]}`, ar: `المرحلة ${stage[1]}` } : undefined);
  return names ? names[lang] : code;
}

/** A status entry with its names filled in, so nothing downstream has to print a bare code. */
export function namedStatus(entry: StatusEntry, code: string): StatusEntry {
  if (entry.nameEn && entry.nameAr) return entry;
  const stage = /^STAGE_(\d+)$/.exec(code);
  const names = STATUS_NAMES[code] ?? (stage ? { en: `Stage ${stage[1]}`, ar: `المرحلة ${stage[1]}` } : undefined);
  return { ...entry, nameEn: entry.nameEn ?? names?.en ?? null, nameAr: entry.nameAr ?? names?.ar ?? null };
}



/** The list a type starts with: the draft, one status per stage, then the states a document can end in. */
export function defaultStatuses(steps: readonly { stepNo: number }[]): StatusDefinition[] {
  const ordered = [...steps].sort((a, b) => a.stepNo - b.stepNo);
  return [
    { code: 'DRAFT', kind: 'draft', stepNo: null },
    ...ordered.map((s) => ({ code: stageStatusCode(s.stepNo), kind: 'stage' as const, stepNo: s.stepNo })),
    ...LIFECYCLE.map((l) => ({ ...l, stepNo: null })),
  ];
}

/**
 * The list a type shows for a cycle it did not write by hand: every status the cycle produces now, none
 * it no longer produces, keeping the names and the order the list already had. A cycle that grew gains
 * the statuses of its new stages beside the stages it had; a cycle that shrank loses the ones it left.
 * Used where the list follows from the cycle (a cycle save, a configuration file written before the
 * cycle changed) rather than being asserted by hand.
 */
export function statusesForCycle(existing: readonly StatusEntry[], defaults: readonly StatusDefinition[]): StatusEntry[] {
  const position = new Map(defaults.map((d, i) => [d.code, i]));
  const kept = new Map<string, StatusEntry>();
  for (const entry of existing) {
    if (position.has(entry.code) && !kept.has(entry.code)) kept.set(entry.code, entry);
  }
  const out: StatusEntry[] = [...kept.values()].map((entry) => {
    const base = defaults[position.get(entry.code)!]!;
    return { ...base, nameEn: entry.nameEn, nameAr: entry.nameAr, seq: 0 };
  });
  // A status the list did not have lands right after the nearest status the cycle puts before it, so a
  // stage the cycle gained sits between its neighbours instead of at the end of the list.
  for (const [index, base] of defaults.entries()) {
    if (kept.has(base.code)) continue;
    let at = 0;
    for (let i = out.length - 1; i >= 0; i -= 1) {
      if (position.get(out[i]!.code)! < index) {
        at = i + 1;
        break;
      }
    }
    out.splice(at, 0, { ...base, nameEn: null, nameAr: null, seq: 0 });
  }
  return out.map((entry, i) => ({ ...entry, seq: i + 1 }));
}

/** The status code a document is in now, from its own type's list. */
export function statusCodeOf(doc: { status: string; currentStep: number | null }): string {
  return doc.status === DocumentStatus.InReview && doc.currentStep !== null ? stageStatusCode(doc.currentStep) : doc.status;
}

export interface StatusLabelInput {
  readonly code: string;
  readonly nameEn?: string | null;
  readonly nameAr?: string | null;
}

const cleanLabel = (value: string | null | undefined): string | null => {
  const trimmed = (value ?? '').trim();
  return trimmed.length === 0 ? null : trimmed;
};

/**
 * Applies the labels and the order the CFO or GM chose. Every code must be one this type has, and
 * every code the type has must appear once, so a status can be renamed and moved but never lost.
 */
export function labelStatuses(
  defaults: readonly StatusDefinition[],
  labels: readonly StatusLabelInput[],
  existing: readonly StatusEntry[] = [],
): StatusEntry[] {
  // A caller that does not send the list keeps the labels already in place for the statuses that survive.
  if (labels.length === 0) {
    const kept = new Map(existing.map((e) => [e.code, e]));
    return defaults.map((d, i) => ({ ...d, nameEn: kept.get(d.code)?.nameEn ?? null, nameAr: kept.get(d.code)?.nameAr ?? null, seq: i + 1 }));
  }
  const byCode = new Map(defaults.map((d) => [d.code, d]));
  const seen = new Set<string>();
  const out: StatusEntry[] = [];
  for (const [index, label] of labels.entries()) {
    const base = byCode.get(label.code);
    if (!base) throw invalid('That status does not belong to this document type', { statuses: label.code });
    if (seen.has(label.code)) throw invalid('A status appears twice in the list', { statuses: label.code });
    seen.add(label.code);
    out.push({ ...base, nameEn: cleanLabel(label.nameEn), nameAr: cleanLabel(label.nameAr), seq: index + 1 });
  }
  const missing = defaults.filter((d) => !seen.has(d.code)).map((d) => d.code);
  if (missing.length > 0) throw invalid('Every status of the type must appear in the list', { statuses: missing.join(',') });
  return out;
}
