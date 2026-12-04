import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = join(__dirname, '../../src');
const files = (dir: string) => readdirSync(join(src, dir)).filter((f) => f.endsWith('.ts')).map((f) => [f, readFileSync(join(src, dir, f), 'utf8')] as const);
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
});
