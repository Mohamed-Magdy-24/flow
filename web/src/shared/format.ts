export const formatDateTime = (iso: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

export const formatAmount = (amount: string | null, currency: string | null, locale: string): string => {
  if (amount === null) return '';
  const n = Number(amount);
  return currency
    ? new Intl.NumberFormat(locale, { style: 'currency', currency }).format(n)
    : new Intl.NumberFormat(locale, { minimumFractionDigits: 2 }).format(n);
};
