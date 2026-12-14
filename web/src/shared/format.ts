/**
 * The locale the product formats for. Arabic is ar-EG so a date reads with Arabic-Indic digits, and
 * English is en-GB so it reads day first: the two shapes the rest of the product already uses.
 */
export const appLocale = (language: string): string => (language === 'ar' ? 'ar-EG' : 'en-GB');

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

export const formatAmount = (amount: string | null, currency: string | null, locale: string): string => {
  if (amount === null) return '';
  const n = Number(amount);
  return currency
    ? new Intl.NumberFormat(locale, { style: 'currency', currency }).format(n)
    : new Intl.NumberFormat(locale, { minimumFractionDigits: 2 }).format(n);
};

/**
 * A figure on its own, grouped and with two decimals exactly as formatAmount renders the same number
 * beside it: a refusal that talks about the amount in a field must write it the way the field writes it.
 */
export const formatFigure = (value: string, locale: string): string =>
  new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value));
