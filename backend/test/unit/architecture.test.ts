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
      const fresh = importsOf(code).filter((i) => i.includes('/infrastructure/') && !knownDebt.has(i));
      expect(fresh, f).toEqual([]);
    }
  });
});
