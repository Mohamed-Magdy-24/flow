import { describe, expect, it } from 'vitest';
import { arResources as ar, enResources as en } from './resources';

const keys = (obj: {[key: string]: unknown}, prefix = ''): string[] =>
  Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? keys(v as {[key: string]: unknown}, `${prefix}${k}.`) : [`${prefix}${k}`],
  );

/**
 * A counted label carries one key per plural form, and Arabic has more forms than English (zero,
 * two, few, many), so parity is compared on the label a screen asks for, not on each form.
 */
const base = (key: string): string => key.replace(/_(zero|one|two|few|many|other)$/, '');

describe('translations', () => {
  it('English and Arabic have exactly the same keys', () => {
    expect([...new Set(keys(ar).map(base))].sort()).toEqual([...new Set(keys(en).map(base))].sort());
  });

  it('no translation is empty', () => {
    for (const file of [en, ar]) for (const k of keys(file)) expect(k.length).toBeGreaterThan(0);
    const flat = (o: {[key: string]: unknown}): string[] => Object.values(o).flatMap((v) => (v && typeof v === 'object' ? flat(v as {[key: string]: unknown}) : [String(v)]));
    for (const value of [...flat(en), ...flat(ar)]) expect(value.trim()).not.toBe('');
  });

  it('no UI string says factory or مصنع: the unit is a Location', () => {
    const flat = (o: {[key: string]: unknown}): string[] => Object.values(o).flatMap((v) => (v && typeof v === 'object' ? flat(v as {[key: string]: unknown}) : [String(v)]));
    for (const value of flat(en)) expect(value).not.toMatch(/factories|factory/i);
    for (const value of flat(ar)) expect(value).not.toContain('مصنع');
    for (const value of flat(ar)) expect(value).not.toContain('مصانع');
  });
});

/**
 * The same rule for every screen, read through the bundler so the test needs no file system:
 * a label a screen names outright has to exist in both dictionaries, or an Arabic screen quietly
 * shows English. A key passed a defaultValue is an intentional fallback and is left alone.
 */
const SCREEN_SOURCES = import.meta.glob('../features/**/*.tsx', { query: '?raw', import: 'default', eager: true }) as {[key: string]: string};

describe('every label the screens ask for exists in both languages', () => {
  /** Present either as a nested path or as one literal dotted key, the way i18next accepts both. */
  const present = (obj: {[key: string]: unknown}, key: string): boolean => {
    if (Object.prototype.hasOwnProperty.call(obj, key)) return true;
    const dot = key.indexOf('.');
    if (dot === -1) return false;
    const head = obj[key.slice(0, dot)];
    return head !== undefined && typeof head === 'object' ? present(head as {[key: string]: unknown}, key.slice(dot + 1)) : false;
  };
  /** A counted label lives under its plural forms, so `x` is present when `x_one` and `x_other` are. */
  const has = (obj: {[key: string]: unknown}, key: string): boolean =>
    present(obj, key) || (present(obj, `${key}_one`) && present(obj, `${key}_other`));

  it('no label a screen names is missing from en.json or ar.json', () => {
    const used = new Set<string>();
    for (const source of Object.values(SCREEN_SOURCES)) {
      for (const match of source.matchAll(/\bt\(\s*'([^'$`]+)'\s*(,|\))/g)) {
        const after = source.slice((match.index ?? 0) + match[0].length, (match.index ?? 0) + match[0].length + 160);
        if (after.includes('defaultValue')) continue;
        used.add(match[1]!);
      }
    }
    const missing = [...used].filter((k) => !has(en as {[key: string]: unknown}, k) || !has(ar as {[key: string]: unknown}, k));
    expect(missing).toEqual([]);
  });
});
