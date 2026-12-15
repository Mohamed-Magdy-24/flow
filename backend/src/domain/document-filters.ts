import { z } from 'zod';

/**
 * The one vocabulary of document-list filters. The list endpoint and a saved
 * filter speak exactly this shape, so a saved filter can never hold a filter
 * the list cannot run, and the list can never accept one a saved filter
 * cannot keep. Every field is a string on the wire: the list reads them from
 * a query string and a saved filter stores them as JSON, unchanged.
 *
 * Dates are calendar days (`YYYY-MM-DD`), read as whole UTC days: a paper
 * created at any time on `createdTo` is inside the range. Amounts are plain
 * decimal strings, the same shape a paper's amount is written in, so no
 * float ever rounds a bound.
 */
const calendarDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2026-12-15')
  .refine((v) => {
    const [y, m, d] = v.split('-').map(Number) as [number, number, number];
    const at = new Date(Date.UTC(y, m - 1, d));
    return at.getUTCFullYear() === y && at.getUTCMonth() === m - 1 && at.getUTCDate() === d;
  }, 'That is not a real calendar date');

/** A non-negative decimal with at most two places, as a paper's amount is written. */
const amountBound = z.string().regex(/^\d{1,16}(\.\d{1,2})?$/, 'Use an amount like 1250.50');

/** Cents as an integer, so two bounds compare exactly. */
const cents = (v: string): bigint => {
  const [whole, frac = ''] = v.split('.') as [string, string?];
  return BigInt(whole) * 100n + BigInt(frac.padEnd(2, '0') || '0');
};

export const documentFilterShape = {
  q: z.string().max(100).optional(),
  status: z.string().max(30).optional(),
  type: z.string().max(10).optional(),
  sort: z.enum(['updated', 'waiting']).optional(),
  /** Inclusive creation-day bounds. */
  createdFrom: calendarDay.optional(),
  createdTo: calendarDay.optional(),
  /** Inclusive amount bounds; papers with no amount never match a bound. */
  amountMin: amountBound.optional(),
  amountMax: amountBound.optional(),
  /** Narrows an amount range to one currency instead of mixing them. */
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
  creatorId: z.string().uuid().optional(),
  /** Who holds the paper now: the open stage's assignee, or whoever the stage resolves to. */
  handlerId: z.string().uuid().optional(),
  /** One factory. Naming it here wins over the active-factory header for this list. */
  siteId: z.string().uuid().optional(),
};

/** The range checks every carrier of these filters applies, list query and saved filter alike. */
export function checkFilterRanges(
  v: { createdFrom?: string | undefined; createdTo?: string | undefined; amountMin?: string | undefined; amountMax?: string | undefined },
  ctx: z.RefinementCtx,
): void {
  if (v.createdFrom && v.createdTo && v.createdFrom > v.createdTo) {
    ctx.addIssue({ code: 'custom', message: 'The first date is after the last date', path: ['createdFrom'] });
  }
  if (v.amountMin && v.amountMax && cents(v.amountMin) > cents(v.amountMax)) {
    ctx.addIssue({ code: 'custom', message: 'The smallest amount is above the largest amount', path: ['amountMin'] });
  }
}

export const documentFilterParams = z.object(documentFilterShape).strict().superRefine(checkFilterRanges);

export type DocumentFilterParams = z.infer<typeof documentFilterParams>;

/** Every filter key, for clients that mirror the set (URL state, saved-filter matching). */
export const DOCUMENT_FILTER_KEYS = [
  'q',
  'status',
  'type',
  'sort',
  'createdFrom',
  'createdTo',
  'amountMin',
  'amountMax',
  'currency',
  'creatorId',
  'handlerId',
  'siteId',
] as const satisfies readonly (keyof DocumentFilterParams)[];
