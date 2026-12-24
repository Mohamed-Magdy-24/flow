import { describe, expect, it } from 'vitest';
import { isDecimalInput, normalizeNumerals, parseAmountInput, parseNumberInput } from './numerals';

describe('normalizeNumerals', () => {
  it('converts Arabic-Indic digits and the Arabic decimal separator', () => {
    expect(normalizeNumerals('١٢٣٤٫٥٦')).toBe('1234.56');
    expect(normalizeNumerals('٠')).toBe('0');
    expect(normalizeNumerals('٩٩٩')).toBe('999');
  });

  it('converts Extended Arabic-Indic digits', () => {
    expect(normalizeNumerals('۱۲۳')).toBe('123');
  });

  it('drops Arabic and Latin thousands grouping', () => {
    expect(normalizeNumerals('١٬٢٣٤')).toBe('1234');
    expect(normalizeNumerals('1,234.50')).toBe('1234.50');
  });

  it('leaves Latin input untouched', () => {
    expect(normalizeNumerals('42.5')).toBe('42.5');
    expect(normalizeNumerals('EGP')).toBe('EGP');
  });
});

describe('parseAmountInput', () => {
  it('accepts an Arabic amount and returns the canonical string', () => {
    expect(parseAmountInput('١٥٠٠٫٧٥')).toBe('1500.75');
    expect(parseAmountInput(' ٢٥ ')).toBe('25');
  });

  it('refuses what the server would refuse', () => {
    expect(parseAmountInput('')).toBeNull();
    expect(parseAmountInput('abc')).toBeNull();
    expect(parseAmountInput('١٢٫٣٤٥')).toBeNull(); // three fraction digits
    expect(parseAmountInput('-5')).toBeNull();
    expect(parseAmountInput('1.2.3')).toBeNull();
    expect(parseAmountInput('١٢٣٤٥٦٧٨٩٠١٢٣٤٥٦٧٨')).toBeNull(); // 17 integer digits
  });
});

describe('parseNumberInput / isDecimalInput', () => {
  it('accepts Arabic numbers, including negatives', () => {
    expect(parseNumberInput('٤٢')).toBe(42);
    expect(parseNumberInput('-٣٫٥')).toBe(-3.5);
    expect(isDecimalInput('٧٫٥')).toBe(true);
    expect(isDecimalInput('٧٫')).toBe(false);
    expect(parseNumberInput('سبعة')).toBeNull();
  });
});
