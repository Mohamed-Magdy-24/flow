/**
 * The locale the product formats for, and the one place the digit rule is applied.
 *
 * The rule: one numeral system for the whole product, in both languages - Latin (0-9) digits, with
 * Latin thousands and decimal separators. Arabic keeps its words (month names, day names, the currency
 * where it is written out) but never its own digits, so a date, a count and an amount on the same
 * screen are the same system. Arabic-Indic digits are gone from the product, not just from money.
 *
 * Why Latin: this is an accounting system. A figure is copied into Excel, printed on a sheet that gets
 * signed, and read against an ERP and a supplier invoice. A Latin figure is unambiguous in all three,
 * and `ar-EG-u-nu-latn` gives Arabic names with Latin digits instead of trading one for the other.
 */
export const appLocale = (language: string): string => (language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB');

export const formatDateTime = (iso: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

/**
 * A time with seconds, for the one screen where two events can share a minute: the audit log. It is the
 * record people read to tell which of two things happened first, so the minute alone is not enough.
 */
export const formatDateTimeSeconds = (iso: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(iso));

/** A bare day, as a date-typed field or a paper's date stores it: "2026-12-31". */
const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A calendar day with no clock on it: a deadline, a date-typed field, an invoice date.
 *
 * A bare day is pinned to UTC so it is the same day for every reader, wherever they are. Anything that
 * carries a clock is an instant, and an instant is read in the reader's own zone: a paper decided at
 * 00:30 in Cairo is that morning's date, not the day before because the server writes UTC.
 */
export const formatDate = (iso: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', ...(DAY_ONLY.test(iso) ? { timeZone: 'UTC' } : {}) }).format(new Date(iso));

/**
 * Money: the grouped figure, then the ISO code, always in that order and always in Latin letters
 * ("175,800.00 EGP"). It is built here rather than left to Intl's currency style, because that style
 * puts the code before the figure in one locale and after it in the other, which is how the same screen
 * ends up with two shapes for the same amount. One formatter, one shape, both languages.
 */
/**
 * The currency an installation writes when a figure carries none of its own. It is the one literal
 * currency code allowed in the source, and it lives here so a screen cannot introduce another.
 */
export const DEFAULT_CURRENCY = 'EGP';

export const formatAmount = (amount: string | null, currency: string | null, locale: string): string => {
  if (amount === null) return '';
  const n = Number(amount);
  if (!Number.isFinite(n)) return '';
  const figure = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  return currency ? `${figure} ${currency}` : figure;
};

/**
 * A figure on its own, grouped and with two decimals exactly as formatAmount renders the same number
 * beside it: a refusal that talks about the amount in a field must write it the way the field writes it.
 */
export const formatFigure = (value: string, locale: string): string =>
  new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value));
