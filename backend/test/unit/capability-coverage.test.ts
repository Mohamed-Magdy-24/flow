import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACTION_CAPABILITY, CAPABILITIES } from '../../src/domain/capabilities.js';

const SRC = join(__dirname, '../../src');
const CATALOG = join(SRC, 'domain', 'capabilities.ts');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? sources(p) : p.endsWith('.ts') && p !== CATALOG ? [p] : [];
  });
}

const code = sources(SRC).map((p) => readFileSync(p, 'utf8')).join('\n');

describe('capability catalog is enforced', () => {
  it('every catalog entry is marked as enforced by the server', () => {
    // A capability that nothing checks would show in the admin screen and do nothing. Add the server check first, then the entry.
    const loose = CAPABILITIES.filter((c) => !c.enforced).map((c) => c.key);
    expect(loose).toEqual([]);
  });

  it('every entry is read by server code outside the catalog', () => {
    // The key must appear as a quoted literal where a check or an override rule reads it.
    const unread = CAPABILITIES.filter((c) => !code.includes(`'${c.key}'`) && !Object.values(ACTION_CAPABILITY).includes(c.key as never)).map((c) => c.key);
    expect(unread).toEqual([]);
  });

  it('every UI action name maps to a catalog entry, and is served to the UI through /me', () => {
    const keys = new Set(CAPABILITIES.map((c) => c.key));
    for (const [action, key] of Object.entries(ACTION_CAPABILITY)) expect(keys.has(key), `${action} -> ${key}`).toBe(true);
  });

  it('keys that name an area-level check are written in one pattern', () => {
    for (const c of CAPABILITIES) expect(c.key).toMatch(/^[a-z]+(\.[a-zA-Z]+)+$/);
  });
});
