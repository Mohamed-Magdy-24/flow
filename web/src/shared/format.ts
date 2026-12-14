/**
 * The locale the product formats for. Arabic is ar-EG so a date reads with Arabic-Indic digits, and
 * English is en-GB so it reads day first: the two shapes the rest of the product already uses.
 */
export const appLocale = (language: string): string => (language === 'ar' ? 'ar-EG' : 'en-GB');

export const formatDateTime = (iso: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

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
