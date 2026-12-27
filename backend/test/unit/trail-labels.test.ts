import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
function loadWebI18n(lang: string): Record<string, unknown> {
  const dir = join(ROOT, `web/src/i18n/${lang}_parts`);
  const out: Record<string, unknown> = {};
  const merge = (a: Record<string, unknown>, b: Record<string, unknown>) => { for (const [k, v] of Object.entries(b)) { if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') merge(a[k] as Record<string, unknown>, v as Record<string, unknown>); else a[k] = v; } };
  for (const f of readdirSync(dir).sort((x, y) => Number(x.match(/\d+/)![0]) - Number(y.match(/\d+/)![0]))) merge(out, JSON.parse(readFileSync(join(dir, f), 'utf8')) as Record<string, unknown>);
  return out;
}

/**
 * Every custody-trail kind the backend can emit has a label in both apps and
 * both languages. The trail prints `tracking.kind.<kind>` on the web and
 * `kind.<kind>` on the phone, and both fall back to the raw key when a label
 * is missing — which is how the `transfer` hand-over would have reached the
 * screen as a code beside rows that read as sentences. The kinds are read
 * from the TrailEvent union itself, not a hand-kept list, so a new kind
 * fails here until it is labelled everywhere.
 */
const ROOT = resolve(__dirname, '../../..');
const readWithParts = (path: string): string => {
  const stem = path.replace(/\.ts$/, '_parts');
  let extra = '';
  try { extra = readdirSync(join(ROOT, stem)).sort().map((f) => readFileSync(join(ROOT, stem, f), 'utf8')).join('\n'); } catch { /* no parts */ }
  return readFileSync(join(ROOT, path), 'utf8') + '\n' + extra;
};

const tracking = readWithParts('backend/src/application/tracking-service.ts');
const union = /export interface TrailEvent \{\s*kind: ([^;]+);/.exec(tracking);
const kinds = [...(union?.[1]?.matchAll(/'([a-z]+)'/g) ?? [])].map((m) => m[1]!);

const webKinds = (lang: 'en' | 'ar'): Record<string, string> =>
  (loadWebI18n(lang) as {
    tracking: { kind: Record<string, string> };
  }).tracking.kind;

const mobileKinds = (lang: 'en' | 'ar'): Record<string, string> =>
  JSON.parse(readFileSync(join(ROOT, `mobile/lib/core/l10n/app_${lang}.arb`), 'utf8')) as Record<string, string>;

describe('every custody-trail kind is labelled in both apps', () => {
  it('found the kinds it is meant to check', () => {
    expect(kinds.length).toBeGreaterThan(5);
    expect(kinds).toContain('transfer');
  });

  for (const lang of ['en', 'ar'] as const) {
    it(`has a web ${lang} label for every kind`, () => {
      const labels = webKinds(lang);
      const missing = kinds.filter((kind) => !labels[kind]).sort();
      expect(missing, `${lang}: ${missing.join(', ')}`).toEqual([]);
    });

    it(`has a mobile ${lang} label for every kind`, () => {
      const labels = mobileKinds(lang);
      const missing = kinds
        .filter((kind) => !labels[`kind${kind[0]!.toUpperCase()}${kind.slice(1)}`])
        .sort();
      expect(missing, `${lang}: ${missing.join(', ')}`).toEqual([]);
    });
  }
});
