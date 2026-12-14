import { describe, expect, it } from 'vitest';
import { appLocale, formatAmountText, formatDateTimeText, formatDayText } from '../../src/domain/locale.js';

/**
 * One numeral system for the product, in both languages.
 *
 * These are the literals the web asserts for the same rule (web/src/shared/format.ts): `ar-EG-u-nu-latn`
 * and `en-GB`, a grouped figure with two decimals and the ISO code after it. The two runtimes cannot
 * import each other, so the contract is that both suites assert the same output for the same input. A
 * change on one side that is not made on the other fails here rather than reaching a supplier's PDF.
 */
describe('the server writes numbers the way the product does', () => {
  it('formats Arabic with Arabic names and Latin digits', () => {
    expect(appLocale('ar')).toBe('ar-EG-u-nu-latn');
    expect(appLocale('en')).toBe('en-GB');
    const arabic = formatDayText('2026-12-31', 'ar');
    expect(arabic.replace(/[\u200E\u200F]/g, '')).toBe('31/12/2026');
    expect(arabic).not.toMatch(/[\u0660-\u0669\u06F0-\u06F9]/);
  });

  it('formats English day first, the same day', () => {
    expect(formatDayText('2026-12-31', 'en')).toBe('31 Dec 2026');
  });

  it('groups an amount and puts the code after the figure, in both languages', () => {
    expect(formatAmountText('1500.50', 'EGP', 'ar')).toBe('1,500.50 EGP');
    expect(formatAmountText('1500.50', 'EGP', 'en')).toBe('1,500.50 EGP');
    expect(formatAmountText('1500.50', 'EGP', 'ar')).not.toMatch(/[\u0660-\u0669]/);
    // No currency on the paper, no invented one.
    expect(formatAmountText('1500.5', null, 'ar')).toBe('1,500.50');
    expect(formatAmountText(null, 'EGP', 'ar')).toBe('');
  });

  it('writes an instant in Latin digits in Arabic too', () => {
    const arabic = formatDateTimeText('2026-12-13T10:00:00.000Z', 'ar');
    expect(arabic).not.toMatch(/[\u0660-\u0669\u06F0-\u06F9]/);
    expect(arabic).toContain('2026');
  });
});
