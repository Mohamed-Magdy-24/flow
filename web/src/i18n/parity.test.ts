import { describe, expect, it } from 'vitest';
import ar from './ar.json';
import en from './en.json';

const keys = (obj: Record<string, unknown>, prefix = ''): string[] =>
  Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? keys(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`],
  );

describe('translations', () => {
  it('English and Arabic have exactly the same keys', () => {
    expect(keys(ar).sort()).toEqual(keys(en).sort());
  });

  it('no translation is empty', () => {
    for (const file of [en, ar]) for (const k of keys(file)) expect(k.length).toBeGreaterThan(0);
    const flat = (o: Record<string, unknown>): string[] => Object.values(o).flatMap((v) => (v && typeof v === 'object' ? flat(v as Record<string, unknown>) : [String(v)]));
    for (const value of [...flat(en), ...flat(ar)]) expect(value.trim()).not.toBe('');
  });
});
