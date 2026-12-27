import { describe, expect, it } from 'vitest';
import { arJson as ar, enJson as en } from './resources';

/**
 * Every label a screen asks for has to exist in both languages. A key that is missing does not
 * fail loudly at runtime: i18next falls back to English (or prints the key), so an Arabic screen
 * quietly shows English. This test reads the screens' own source, collects the keys they ask for
 * and checks both dictionaries, so a label added without a translation fails here instead.
 */
const SCREENS = [
  '../features/settings/PaperPermissionsPage.tsx',
  '../features/documents/PrintSheetPage.tsx',
  // The print decision labels are resolved in the view DTO, not the screen.
  '../features/documents/printSheetView.ts',
];

/** The screens' own source, read by the bundler so the test needs no file system access. */
const sources = import.meta.glob('../features/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as {[key: string]: string};
const read = (rel: string): string => {
  const source = sources[rel];
  if (typeof source !== 'string') throw new Error(`The screen ${rel} was not found next to the test`);
  return source;
};
const at = (dict: {[key: string]: unknown}, dotted: string): unknown =>
  dotted.split('.').reduce<unknown>((node, part) => (node && typeof node === 'object' ? (node as {[key: string]: unknown})[part] : undefined), dict);

/** t('a.b') — a label named outright. */
const staticKeys = (source: string) => [...source.matchAll(/\bt\('([^']+)'/g)].map((m) => m[1]!);
/** t(`a.b.${x}`) — a label chosen from a group at runtime, so the whole group must exist. */
const groups = (source: string) => [...source.matchAll(/\bt\(`([A-Za-z.]+)\$\{/g)].map((m) => m[1]!.replace(/\.$/, ''));

describe('the labels the paper rights and printing screens ask for', () => {
  const texts = SCREENS.map(read);
  const keys = [...new Set(texts.flatMap(staticKeys))].sort();
  const groupKeys = [...new Set(texts.flatMap(groups))].sort();

  it('are found in the screens themselves', () => {
    expect(keys.length).toBeGreaterThan(10);
    expect(groupKeys).toContain('paper.kind');
    expect(groupKeys).toContain('print.decisionKind');
  });

  it.each(['en', 'ar'] as const)('all exist in %s', (lng) => {
    const dict = (lng === 'en' ? en : ar) as {[key: string]: unknown};
    expect(keys.filter((k) => typeof at(dict, k) !== 'string')).toEqual([]);
    expect(groupKeys.filter((g) => {
      const group = at(dict, g);
      return !group || typeof group !== 'object' || Object.keys(group).length === 0;
    })).toEqual([]);
  });
});
