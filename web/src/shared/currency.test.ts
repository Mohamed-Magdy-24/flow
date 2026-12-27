import { describe, expect, it } from 'vitest';
import { DEFAULT_CURRENCY, formatAmount } from './format';

/**
 * A currency code written into a screen is how the same amount ends up rendered two ways: "EGP 16,200"
 * from a hand-built template beside "16,200.00 EGP" from the formatter, on the same page. This test
 * reads the source and refuses a currency literal outside the one place that owns it, so the mix cannot
 * come back one screen at a time.
 *
 * It is deliberately a source scan rather than a render test: a render test only covers the screens
 * somebody remembered to write a test for.
 */
const CURRENCY_CODES = /\b(EGP|USD|EUR|GBP|SAR|AED|KWD|QAR|OMR|BHD|JOD|MAD|TND|DZD|LYD|IQD|ILS)\b/;
const OWNER = './format.ts';

const sources = import.meta.glob(['./**/*.{ts,tsx}', '../**/*.{ts,tsx}'], { query: '?raw', import: 'default', eager: true }) as {[key: string]: string};

/** Comments explain the rule and may name a code; only code that can reach a screen is checked. */
const withoutComments = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('currency codes', () => {
  it('are written in one place and never in a screen', () => {
    const offenders = Object.entries(sources)
      .filter(([path]) => !/\.test\.(ts|tsx)$/.test(path) && !path.endsWith(OWNER))
      .filter(([, text]) => CURRENCY_CODES.test(withoutComments(text)))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
  });

  it('render as the figure first and the ISO code after it, in both languages', () => {
    expect(formatAmount('175800', DEFAULT_CURRENCY, 'en-GB')).toBe('175,800.00 EGP');
    expect(formatAmount('175800', DEFAULT_CURRENCY, 'ar-EG-u-nu-latn')).toBe('175,800.00 EGP');
    // No Arabic-Indic digit anywhere in an amount.
    expect(formatAmount('175800', DEFAULT_CURRENCY, 'ar-EG-u-nu-latn')).not.toMatch(/[\u0660-\u0669]/);
  });
});
