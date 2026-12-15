/**
 * The product's one numeral system, as the server applies it.
 *
 * The rule: Latin (0-9) digits in both languages, with Latin thousands and decimal separators. Arabic
 * keeps its words - month names, the currency where it is written out - and never its own digits, so a
 * date and an amount on the same sheet are the same system. This is an accounting product: a figure is
 * copied into Excel, printed on a sheet that gets signed, and read against a supplier's invoice, and a
 * Latin figure is unambiguous in all three. `ar-EG-u-nu-latn` is what gives Arabic names with Latin
 * digits instead of trading one for the other.
 *
 * The web applies the same rule in web/src/shared/format.ts. The two runtimes cannot import each other
 * (the backend compiles with rootDir src, the web bundles from web/src), so this is the server's single
 * copy and both test suites assert the same literal output for the same inputs: a change on one side
 * that is not made on the other fails a test rather than reaching a supplier's PDF.
 */
export const appLocale = (language: string): string => (language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB');

/** A day and a clock time, the way the screen writes the same instant. */
export const formatDateTimeText = (value: Date | string, language: string): string =>
  new Intl.DateTimeFormat(appLocale(language), { dateStyle: 'medium', timeStyle: 'short' })
    .format(value instanceof Date ? value : new Date(value));

const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A calendar day with no clock on it: a deadline, an invoice date, a date-typed field. A bare day is
 * pinned to UTC so it is the same day for every reader; anything with a clock is an instant and is read
 * in the server's zone, which is what the printed sheet already did.
 */
export const formatDayText = (value: Date | string, language: string): string =>
  new Intl.DateTimeFormat(appLocale(language), { dateStyle: 'medium', ...(typeof value === 'string' && DAY_ONLY.test(value) ? { timeZone: 'UTC' } : {}) })
    .format(value instanceof Date ? value : new Date(value));

/**
 * Money on paper: the grouped figure with two decimals, then the ISO code, always in that order and
 * always Latin letters (the figure, a space, then the code). The shape is fixed here rather than left to Intl's currency
 * style, which puts the code before the figure in one locale and after it in the other - two shapes for
 * the same amount on two sheets.
 */
export const formatAmountText = (amount: string | number | null | undefined, currency: string | null | undefined, language: string): string => {
  if (amount === null || amount === undefined || amount === '') return '';
  const n = Number(amount);
  if (!Number.isFinite(n)) return '';
  const figure = new Intl.NumberFormat(appLocale(language), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  return currency ? `${figure} ${currency}` : figure;
};
