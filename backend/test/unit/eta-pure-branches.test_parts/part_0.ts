import { describe, expect, it } from 'vitest';
import { canonicalHash, canonicalize, CanonicalError } from '../../../src/domain/eta/canonical.js';
import { checkInvoice } from '../../../src/domain/eta/checks.js';
import { add, divideHalfUp, formatDecimal, isNegative, multiply, parseDecimal, percentOf, subtract, sum, toJsonNumber } from '../../../src/domain/eta/decimal.js';
import { buildEtaInvoice, taxTypeRule, type EtaInvoice } from '../../../src/domain/eta/invoice.js';

describe('exact decimal money', () => {
  it.each([
    ['0', 0n],
    ['1234.5', 123_450_000n],
    ['12.34567', 1_234_567n],
    ['-2.25', -225_000n],
    [' 7 ', 700_000n],
    ['0.00001', 1n],
    ['-0.00001', -1n],
    ['999999999999999', 99_999_999_999_999_900_000n],
  ])('parses %s exactly', (text, expected) => {
    expect(parseDecimal(text)).toBe(expected);
  });

  it.each(['', 'abc', '1.234567', '1.', '.5', '1,000', '1e3', '--1', '1234567890123456'])('refuses %j as an amount', (text) => {
    expect(() => parseDecimal(text)).toThrow(/at most 5 decimal places/);
    expect(() => parseDecimal(text, 'quantity')).toThrow(/^quantity must be/);
  });

  it.each([
    [0n, '0.00'],
    [100_000n, '1.00'],
    [150_000n, '1.50'],
    [123_456n, '1.23456'],
    [100_010n, '1.0001'],
    [-225_000n, '-2.25'],
    [1n, '0.00001'],
    [10n, '0.0001'],
    [-1n, '-0.00001'],
  ])('formats %s the way ETA reads it', (value, expected) => {
    expect(formatDecimal(value)).toBe(expected);
    expect(toJsonNumber(value)).toBe(Number(expected));
  });

  it('round-trips every shape it formats', () => {
    for (const text of ['0.00', '1.50', '1234.50', '0.00001', '-99.99']) {
      expect(formatDecimal(parseDecimal(text))).toBe(text);
    }
  });

  it('divides rounding half away from zero, in both directions', () => {
    expect(divideHalfUp(5n, 2n)).toBe(3n);
    expect(divideHalfUp(-5n, 2n)).toBe(-3n);
    expect(divideHalfUp(5n, -2n)).toBe(-3n);
    expect(divideHalfUp(-5n, -2n)).toBe(3n);
    expect(divideHalfUp(4n, 2n)).toBe(2n);
    expect(divideHalfUp(1n, 3n)).toBe(0n);
    expect(divideHalfUp(2n, 3n)).toBe(1n);
    expect(() => divideHalfUp(1n, 0n)).toThrow(/division by zero/);
  });

  it('adds, subtracts, multiplies and takes percentages exactly', () => {
    expect(add(parseDecimal('1.10'), parseDecimal('2.20'))).toBe(parseDecimal('3.30'));
    expect(subtract(parseDecimal('1.10'), parseDecimal('2.20'))).toBe(parseDecimal('-1.10'));
    expect(multiply(parseDecimal('2.5'), parseDecimal('1000'))).toBe(parseDecimal('2500'));
    expect(multiply(parseDecimal('0.33333'), parseDecimal('3'))).toBe(parseDecimal('0.99999'));
    expect(percentOf(parseDecimal('2500'), parseDecimal('14'))).toBe(parseDecimal('350'));
    expect(percentOf(parseDecimal('500.5'), parseDecimal('14'))).toBe(parseDecimal('70.07'));
    expect(sum([])).toBe(0n);
    expect(sum([parseDecimal('1'), parseDecimal('2'), parseDecimal('-0.5')])).toBe(parseDecimal('2.5'));
    expect(isNegative(-1n)).toBe(true);
    expect(isNegative(0n)).toBe(false);
    expect(isNegative(1n)).toBe(false);
  });

  it('names the tax types it implements and refuses the rest', () => {
    expect(taxTypeRule('T1')).toEqual({ kind: 'percentage', addsToLineTotal: true });
    expect(taxTypeRule('T3')).toEqual({ kind: 'fixed', addsToLineTotal: true });
    expect(taxTypeRule('T4').addsToLineTotal).toBe(false);
    expect(() => taxTypeRule('T13')).toThrow(/not supported/);
    expect(() => taxTypeRule('XX')).toThrow(/never sent to ETA/);
  });
});

describe('the canonical bytes ETA signs', () => {
  it('upper-cases names, quotes values as written, and repeats an array name per element', () => {
    expect(canonicalize('{"a":1,"b":[1,"x",true,null],"c":{"d":0.50}}')).toBe(
      '"A""1""B""B""1""B""x""B""true""B""null""C""D""0.50"',
    );
    expect(canonicalize('{"lines":[{"x":1},{"x":2}]}')).toBe('"LINES""LINES""X""1""LINES""X""2"');
    expect(canonicalize('{}')).toBe('');
    expect(canonicalize('{"a":[],"b":{}}')).toBe('"A""B"');
    expect(canonicalize(' { "a" : -1.5e3 } ')).toBe('"A""-1.5e3"');
  });

  it('decodes string escapes the way JSON does', () => {
    expect(canonicalize('{"a":"x\\ny\\t\\"q\\"\\\\\\/\\b\\f\\r"}')).toBe('"A""x\ny\t"q"\\/\b\f\r"');
    expect(canonicalize('{"a":"\\u0041\\u00e9"}')).toBe('"A""Aé"');
    expect(canonicalHash('{"a":1}')).toMatch(/^[0-9a-f]{64}$/);
    expect(canonicalHash('{"a":1}')).not.toBe(canonicalHash('{"a":2}'));
    expect(canonicalHash('{ "a" : 1 }')).toBe(canonicalHash('{"a":1}'));
  });

  it.each([
    ['[1,2]', /must be a JSON object/],
    ['"text"', /must be a JSON object/],
    ['', /must be a JSON object/],
    ['{"a"}', /expected a colon/],
    ['{"a":}', /unexpected value/],
    ['{"a":tru}', /unexpected value/],
    ['{a:1}', /expected a string/],
    ['{"a":"unterminated}', /unterminated string/],
    ['{"a":"bad\\xescape"}', /bad escape/],
    ['{"a":"bad\\u12xz"}', /bad unicode escape/],
    ['{"a":"ends with backslash\\', /unterminated string/],
  ])('refuses the malformed document %j', (json, message) => {
    expect(() => canonicalize(json)).toThrow(CanonicalError);
    expect(() => canonicalize(json)).toThrow(message);
  });
});

export const NOW = new Date('2026-12-10T10:00:00Z');

export function validInvoice(): EtaInvoice {
  return buildEtaInvoice({
    issuer: {
      rin: '113317713',
      name: 'Flow Factory',
      activityCode: '2599',
      branchId: '0',
      address: { country: 'EG', governate: 'Cairo', regionCity: 'Nasr City', street: '12 Factory Road', buildingNumber: '12' },
    },
    receiver: {
      type: 'B',
      id: '313717919',
      name: 'Buyer Company',
      address: { country: 'EG', governate: 'Giza', regionCity: 'Dokki', street: '4 Nile Street', buildingNumber: '4' },
    },
    issuedAt: new Date('2026-12-10T09:30:00Z'),
    internalId: 'PR-2026-00042',
    lines: [
      { description: 'Steel sheet', itemType: 'EGS', itemCode: 'EG-1', unitType: 'TNE', quantity: '2', unitPrice: '1000', taxCode: 'T1', taxSubtype: 'V009', taxRate: '14' },
    ],
  }).invoice;
}

export const codesOf = (invoice: EtaInvoice): string[] => checkInvoice(invoice, { now: NOW }).map((v) => v.code);
