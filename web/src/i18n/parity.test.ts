import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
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

describe('every label a screen asks for exists in both languages', () => {
  const SRC = join(dirname(fileURLToPath(import.meta.url)), '..');
  const sources = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const p = join(dir, name);
      return statSync(p).isDirectory() ? sources(p) : /\.tsx?$/.test(p) && !p.endsWith('.test.ts') && !p.endsWith('.test.tsx') ? [p] : [];
    });
  /** Static keys only: a template key is built at run time and cannot be checked here. */
  const usedKeys = (): string[] => {
    const out = new Set<string>();
    for (const file of sources(SRC)) {
      const code = readFileSync(file, 'utf8');
      for (const m of code.matchAll(/\bt\(\s*'([^'$`]+)'\s*(,|\))/g)) {
        const after = code.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 160);
        // A key given a defaultValue is an intentional fallback, not a missing label.
        if (after.includes('defaultValue')) continue;
        out.add(m[1]!);
      }
    }
    return [...out];
  };
  /** A key is present either as a nested path or as one literal dotted key, the way i18next accepts both. */
  const present = (obj: Record<string, unknown>, key: string): boolean => {
    if (Object.prototype.hasOwnProperty.call(obj, key)) return true;
    const dot = key.indexOf('.');
    if (dot === -1) return false;
    const head = obj[key.slice(0, dot)];
    return head !== undefined && typeof head === 'object' ? present(head as Record<string, unknown>, key.slice(dot + 1)) : false;
  };
  /** A counted label lives under its plural forms, so `x` is present when `x_one` and `x_other` are. */
  const has = (obj: Record<string, unknown>, key: string): boolean =>
    present(obj, key) || (present(obj, `${key}_one`) && present(obj, `${key}_other`));

  it('no label used in the app is missing from en.json or ar.json', () => {
    const missing = usedKeys().filter((k) => !has(en, k) || !has(ar, k));
    expect(missing).toEqual([]);
  });
});
