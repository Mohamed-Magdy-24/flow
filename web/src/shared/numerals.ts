/**
 * Arabic-Indic numerals are accepted wherever a figure is typed and stored
 * as the Latin digits the rest of the product writes (see format.ts: one
 * numeral system on screen, in Excel and against the ERP). A person whose
 * keyboard produces ١٢٣٤٫٥٦ must not be told the amount is invalid, and the
 * value that reaches the server is always the canonical "1234.56".
 *
 * Covered: Arabic-Indic digits (U+0660..U+0669), Extended Arabic-Indic
 * digits (U+06F0..U+06F9, Persian/Urdu keyboards), the Arabic decimal
 * separator ٫ (U+066B), the Arabic thousands separator ٬ (U+066C) and the
 * Arabic percent sign ٪ (U+066A). Latin thousands commas and spaces used as
 * grouping are dropped too, so a pasted "1,234.50" is read as one figure.
 */
export function normalizeNumerals(raw: string): string {
  let out = '';
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x0660 && code <= 0x0669) out += String(code - 0x0660);
    else if (code >= 0x06f0 && code <= 0x06f9) out += String(code - 0x06f0);
    else if (ch === '٫') out += '.';
    else if (ch === '٬' || ch === ',' || ch === ' ' || ch === ' ' || ch === ' ') continue;
    else if (ch === '٪') out += '%';
    else if (ch === '−') out += '-'; // minus sign some keyboards emit
    else out += ch;
  }
  return out;
}

/** True when the value, once normalized, is a plain decimal figure. */
export function isDecimalInput(raw: string): boolean {
  return /^-?\d+(\.\d+)?$/.test(normalizeNumerals(raw.trim()));
}

/**
 * An amount as the server accepts it: up to 16 integer digits and two
 * fraction digits, never negative. Returns the canonical string to send,
 * or null when the typed value is not such an amount (the caller shows an
 * inline error instead of letting the server refuse the whole form).
 */
export function parseAmountInput(raw: string): string | null {
  const normalized = normalizeNumerals(raw.trim());
  return /^\d{1,16}(\.\d{1,2})?$/.test(normalized) ? normalized : null;
}

/** A free number field: PayloadDto finite decimal, returned as a number. */
export function parseNumberInput(raw: string): number | null {
  const normalized = normalizeNumerals(raw.trim());
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}
