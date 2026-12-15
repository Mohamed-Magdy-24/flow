/**
 * The installation currency: the one currency a paper, budget line or invoice falls back to when
 * nothing more specific was entered. It is configuration (INSTALLATION_CURRENCY), not code — this
 * default is the only place the shipped value is written, and every caller that needs a fallback
 * receives the configured code instead of naming a currency itself. A document's own currency is
 * always data and wins over this fallback.
 */
export const DEFAULT_INSTALLATION_CURRENCY = 'EGP';

/** A currency code is three Latin letters, stored upper-case (ISO 4217 shape; the table itself is data). */
export const CURRENCY_CODE = /^[A-Za-z]{3}$/;

export function normalizeCurrencyCode(value: string): string {
  return value.trim().toUpperCase();
}
