import { describe, expect, it } from 'vitest';
import { asText, isoDate, readPage, valueAt } from '../../src/domain/odata-records.js';

/**
 * The two OData dialects NAV answers in: v4 (`value`, ISO dates) and v3
 * (`results`, `/Date(...)/`). A reader that assumes one dialect reads an
 * empty archive from the other, so both shapes and the malformed ones are
 * pinned here.
 */
describe('odata records', () => {
  it('reads a v4 page, drops non-record entries, and follows the next link', () => {
    const page = readPage({
      value: [{ No: 'PI-1' }, null, 'junk', [1], 7, { No: 'PI-2' }],
      '@odata.nextLink': 'https://nav.example/next',
    });
    expect(page.records).toEqual([{ No: 'PI-1' }, { No: 'PI-2' }]);
    expect(page.next).toBe('https://nav.example/next');
  });

  it('reads a v3 page and its __next, and an empty answer as an empty page', () => {
    expect(readPage({ results: [{ No: 'PI-1' }], __next: 'https://nav.example/more' })).toEqual({
      records: [{ No: 'PI-1' }],
      next: 'https://nav.example/more',
    });
    expect(readPage(null)).toEqual({ records: [], next: null });
    expect(readPage(undefined)).toEqual({ records: [], next: null });
    expect(readPage({ value: 'not-a-collection' })).toEqual({ records: [], next: null });
    expect(readPage({ value: [], '@odata.nextLink': '' }).next).toBeNull();
    expect(readPage({ value: [], '@odata.nextLink': 42 }).next).toBeNull();
  });

  it('walks a dotted path through objects and arrays, and stops honestly', () => {
    const source = { value: [{ No: 'PI-1', lines: [{ Amount: 5 }] }], meta: { total: 1 } };
    expect(valueAt(source, '')).toBe(source);
    expect(valueAt(source, 'meta.total')).toBe(1);
    expect(valueAt(source, 'value.0.No')).toBe('PI-1');
    expect(valueAt(source, 'value.0.lines.0.Amount')).toBe(5);
    expect(valueAt(source, 'value.first.No')).toBeUndefined();
    expect(valueAt(source, 'value.9.No')).toBeUndefined();
    expect(valueAt(source, 'missing.deeper')).toBeUndefined();
    expect(valueAt({ a: null }, 'a.b')).toBeUndefined();
    expect(valueAt({ a: 7 }, 'a.b')).toBeUndefined();
    expect(valueAt(null, 'a')).toBeUndefined();
  });

  it('reads dates from either dialect and refuses what is not a date', () => {
    expect(isoDate('2026-12-01')).toBe('2026-12-01');
    expect(isoDate(' 2026-12-01T10:00:00Z ')).toBe('2026-12-01');
    expect(isoDate('/Date(1388534400000)/')).toBe('2014-01-01');
    expect(isoDate('/Date(1388534400000+0200)/')).toBe('2014-01-01');
    expect(isoDate(new Date('2026-06-15T12:00:00Z'))).toBe('2026-06-15');
    expect(isoDate(1388534400000)).toBe('2014-01-01');
    expect(isoDate(new Date('not a date'))).toBeNull();
    expect(isoDate(Number.NaN)).toBeNull();
    expect(isoDate(Number.POSITIVE_INFINITY)).toBeNull();
    expect(isoDate('/Date(99999999999999999)/')).toBeNull();
    expect(isoDate('01/12/2026')).toBeNull();
    expect(isoDate('')).toBeNull();
    expect(isoDate(null)).toBeNull();
    expect(isoDate({})).toBeNull();
    expect(isoDate(true)).toBeNull();
  });

  it('writes a value as text the way the service wrote it, or not at all', () => {
    expect(asText('PI-1')).toBe('PI-1');
    expect(asText(12500)).toBe('12500');
    expect(asText(0)).toBe('0');
    expect(asText(true)).toBe('true');
    expect(asText(false)).toBe('false');
    expect(asText(new Date('2026-06-15T12:00:00Z'))).toBe('2026-06-15T12:00:00.000Z');
    expect(asText(new Date('not a date'))).toBeNull();
    expect(asText('')).toBeNull();
    expect(asText(null)).toBeNull();
    expect(asText(undefined)).toBeNull();
    expect(asText({ No: 'PI-1' })).toBeNull();
    expect(asText(['PI-1'])).toBeNull();
  });
});
