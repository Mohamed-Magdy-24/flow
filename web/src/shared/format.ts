/**
 * The locale the product formats for. Arabic is ar-EG so a date reads with Arabic-Indic digits, and
 * English is en-GB so it reads day first: the two shapes the rest of the product already uses.
 */
export const appLocale = (language: string): string => (language === 'ar' ? 'ar-EG' : 'en-GB');

export const formatDateTime = (iso: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

/** A calendar day with no clock: a deadline, a date-typed field, an invoice date. */
export const formatDate = (iso: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(iso));

export const formatAmount = (amount: string | null, currency: string | null, locale: string): string => {
  if (amount === null) return '';
  const n = Number(amount);
  return currency
    ? new Intl.NumberFormat(locale, { style: 'currency', currency }).format(n)
    : new Intl.NumberFormat(locale, { minimumFractionDigits: 2 }).format(n);
};
