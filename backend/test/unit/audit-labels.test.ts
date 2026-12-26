import { readFileSync, readdirSync, statSync } from 'node:fs';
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
 * The audit log prints a label for every action and entity the backend can write, and prints the raw
 * code when a label is missing. That fallback is why three codes reached the screen in Latin beside
 * rows that read as Arabic sentences: nothing failed, so nothing told anyone.
 *
 * This test walks the backend's own `audit.append({ … })` calls, collects the entity and action
 * literals, and fails when either dictionary has no label for one of them. It reads the source rather
 * than a list someone maintains by hand, because a hand-written list is the thing that goes stale.
 *
 * What it cannot see: an action or entity built from a variable (`kind === 'overdue' ? 'a' : 'b'`),
 * and a call that does not use an object literal. Those keep their raw code, so the fallback stays.
 */
const ROOT = resolve(__dirname, '../../..');

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
    else if (entry.endsWith('.ts')) out.push(full);
  }
  return out;
}

/** The text inside each `audit.append(` call, with nested parentheses balanced. */
function auditCalls(source: string): string[] {
  const out: string[] = [];
  const marker = /audit\.append\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = marker.exec(source)) !== null) {
    let i = m.index + m[0].length;
    let depth = 1;
    while (i < source.length && depth > 0) {
      if (source[i] === '(') depth += 1;
      else if (source[i] === ')') depth -= 1;
      i += 1;
    }
    out.push(source.slice(m.index + m[0].length, i));
  }
  return out;
}

const collected = { actions: new Set<string>(), entities: new Set<string>() };
for (const file of sourceFiles(join(ROOT, 'backend/src'))) {
  for (const call of auditCalls(readFileSync(file, 'utf8'))) {
    const action = /action:\s*'([a-z_]+)'/.exec(call);
    const entity = /entity:\s*'([a-z_]+)'/.exec(call);
    if (action) collected.actions.add(action[1]!);
    if (entity) collected.entities.add(entity[1]!);
  }
}

const dictionary = (lang: 'en' | 'ar') =>
  loadWebI18n(lang) as {
    audit: { action: Record<string, string>; entity: Record<string, string> };
  };

describe('every audit code the backend writes has a label in both languages', () => {
  it('found the codes it is meant to check', () => {
    // A guard against a refactor that makes the scan find nothing and the test pass for the wrong reason.
    expect(collected.actions.size).toBeGreaterThan(30);
    expect(collected.entities.size).toBeGreaterThan(15);
  });

  for (const lang of ['en', 'ar'] as const) {
    it(`has an ${lang} label for every action`, () => {
      const labels = dictionary(lang).audit.action;
      const missing = [...collected.actions].filter((code) => !labels[code]).sort();
      expect(missing, `${lang}: ${missing.join(', ')}`).toEqual([]);
    });

    it(`has an ${lang} label for every entity`, () => {
      const labels = dictionary(lang).audit.entity;
      const missing = [...collected.entities].filter((code) => !labels[code]).sort();
      expect(missing, `${lang}: ${missing.join(', ')}`).toEqual([]);
    });
  }
});
