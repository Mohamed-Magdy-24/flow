import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = join(__dirname, '../../src');

/** Every .ts file under a src directory, subdirectories included, as [relative path, code]. */
const files = (dir: string): [string, string][] =>
  readdirSync(join(src, dir), { recursive: true })
    .filter((f): f is string => typeof f === 'string' && f.endsWith('.ts'))
    .map((f) => [relative(src, join(src, dir, f)), readFileSync(join(src, dir, f), 'utf8')] as const);

/** Runtime imports only: a type-only import of a concrete class is erased and couples nothing at run time. */
const importsOf = (code: string) => [...code.matchAll(/^import\s+(?!type\b)[^;]*?from\s+'([^']+)'/gm)].map((m) => m[1]!);

describe('layering', () => {
  it('the domain imports nothing from application, infrastructure or interfaces', () => {
    for (const [f, code] of files('domain')) {
      expect(importsOf(code).filter((i) => /\/(application|infrastructure|interfaces)\//.test(i)), f).toEqual([]);
    }
  });
  it('application services use ports for security and storage instead of importing infrastructure implementations', () => {
    for (const [f, code] of files('application')) {
      expect(importsOf(code).filter((i) => /infrastructure\/(security|storage|pdf|realtime)\//.test(i)), f).toEqual([]);
    }
  });
  /**
   * Dependency inversion ratchet: application code receives its collaborators from the
   * composition root, so it must not reach into infrastructure at run time. The imports
   * below predate that rule and are the whole of the remaining debt — withTransaction
   * (the pool helper every service opens its transaction through), the stateless role
   * catalogue several services still construct inline, and three one-off helpers.
   * This list may only shrink: a new runtime infrastructure import fails here, and
   * removing one of these means deleting its line in the same change.
   */
  it('application code adds no new runtime infrastructure imports', () => {
    const knownDebt = new Set([
      '../infrastructure/db/pool.js',
      '../infrastructure/repositories/role-repository.js',
      '../infrastructure/repositories/config-transfer-repository.js',
      '../infrastructure/eta/portal-client.js',
      '../infrastructure/zip.js',
    ]);
    for (const [f, code] of files('application')) {
      const fresh = importsOf(code).filter((i) => i.includes('/infrastructure/') && !knownDebt.has(i.replace(/^(\.\.\/)+/,'../')));
      expect(fresh, f).toEqual([]);
    }
  });

  /**
   * God-class ratchet: a file that grows past the cap is a class doing several jobs, and the
   * split that fixes it is always cheaper now than later. The files below predate the cap and
   * are the whole of the remaining debt — this list may only shrink: a new file over the cap
   * fails here, and splitting one of these means deleting its line in the same change.
   */
  it('no source file grows into a god class', () => {
    const cap = 200;
    const knownDebt = new Set<string>([
    ]);
    const over: string[] = [];
    for (const entry of readdirSync(src, { recursive: true })) {
      if (typeof entry !== 'string' || !entry.endsWith('.ts')) continue;
      const code = readFileSync(join(src, entry), 'utf8');
      // A trailing newline ends the last line; it is not a line of its own, so a file of exactly
      // `cap` lines is at the cap, not over it. The cap itself is unchanged.
      const lines = code.split('\n').length - (code.endsWith('\n') ? 1 : 0);
      if (lines > cap && !knownDebt.has(entry)) over.push(entry);
    }
    expect(over).toEqual([]);
  });

  /**
   * Named modules only: a split lands in a directory named after its barrel
   * (auth-service.ts beside auth-service/) with files named for what they
   * hold. The old mechanical split — a `_parts` directory of `part_N.ts`
   * files — says nothing about what is inside and must not come back.
   */
  it('no mechanical part files or directories remain in src', () => {
    const mechanical = readdirSync(src, { recursive: true })
      .filter((entry): entry is string => typeof entry === 'string')
      .filter((entry) => entry.split('/').some((segment) => segment.endsWith('_parts') || /^part_\d+\.ts$/.test(segment)));
    expect(mechanical).toEqual([]);
  });
});
