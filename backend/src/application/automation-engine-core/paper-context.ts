import type { AutomationContext } from '../../domain/automation-condition.js';

interface Doc {
  readonly status: string;
  readonly currentStep?: number | null;
  readonly siteId: string;
  readonly departmentId?: string | null;
  readonly creatorId: string;
  readonly amount?: string | number | null;
}

/**
 * What a run's steps see of the paper the run is about: the fields the acting account may read, plus the
 * facts that decide a condition - its status, its stage, who wrote it - read fresh on every step.
 */
export function paperView(doc: Doc, filtered: {[key: string]: unknown}, amountVisible: boolean): AutomationContext['paper'] {
  const view: {[key: string]: unknown} = {
    ...filtered,
    id: String(filtered.id ?? ''),
    status: doc.status,
    step: doc.currentStep ?? null,
    siteId: doc.siteId,
    departmentId: doc.departmentId ?? null,
    creatorId: doc.creatorId,
  };
  // The amount keeps the shape the paper carries it in, and a body that already had it keeps that one.
  if (amountVisible && view.amount === undefined && doc.amount !== null && doc.amount !== undefined) view.amount = doc.amount;
  return view as AutomationContext['paper'];
}
