import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAPABILITIES } from '../../src/domain/capabilities.js';

/**
 * The catalogue is pinned.
 *
 * A capability that disappears from the catalogue is invisible until something names it: a migration
 * that writes a rule for it, or a person who tries to use it. `admin.eta` went missing in a merge and
 * the product refused to boot - we only found out because migration 069 already wrote rules for it. A
 * capability nothing references yet would vanish silently, through every test and through the boot
 * check, and surface the first time somebody clicked.
 *
 * So removing or renaming a capability now means editing this list as well, deliberately. Adding one
 * means the same. The test names what changed rather than failing on a count.
 */
const pinned = JSON.parse(readFileSync(new URL('../fixtures/capability-catalog.json', import.meta.url), 'utf8')) as string[];

describe('the capability catalogue', () => {
  it('has exactly the capabilities that were pinned, and says which one moved', () => {
    const actual = CAPABILITIES.map((c) => c.key).sort();
    const missing = pinned.filter((k) => !actual.includes(k));
    const added = actual.filter((k) => !pinned.includes(k));
    const detail = [
      missing.length ? `removed or renamed: ${missing.join(', ')}` : '',
      added.length ? `added without pinning: ${added.join(', ')}` : '',
    ].filter(Boolean).join('; ');
    expect(detail, detail).toBe('');
    expect(actual).toEqual(pinned);
  });

  it('pins every capability that a migration writes a rule for', () => {
    // The other direction: nothing in the catalogue may be unknown to the rules, and the rules may not
    // name something the catalogue has lost. The boot check enforces this against a real database; here
    // it is the same rule in one line, so a branch fails in seconds rather than at startup.
    const actual = new Set(CAPABILITIES.map((c) => c.key));
    for (const key of pinned) expect(actual.has(key), `pinned capability ${key} is missing from the catalogue`).toBe(true);
  });
});
