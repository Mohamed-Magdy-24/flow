import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(__dirname, '../../src');
const CONTRACT = resolve(__dirname, '../../../web/src/i18n/backend-error-codes.json');

/** Every file under a directory, so a new folder of routes is scanned without editing this test. */
function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : path.endsWith('.ts') ? [path] : [];
  });
}

/**
 * The screens answer by code, not by the server's sentence, so a code the surfaces have not been
 * taught is a person reading "Something went wrong". The list of codes lives beside the sentences
 * (web/src/i18n/backend-error-codes.json) and this proves the server emits nothing outside it, so a
 * new refusal cannot land without its sentence.
 */
describe('every refusal the server emits is on the contract list', () => {
  it('emits no error code the contract does not name', () => {
    const contract = JSON.parse(readFileSync(CONTRACT, 'utf8')) as { codes: string[] };
    const emitted = new Set<string>();
    for (const file of filesUnder(SRC)) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(/new AppError\(\s*'([a-z_]+)'/g)) emitted.add(match[1] as string);
    }
    expect(emitted.size).toBeGreaterThan(0);
    expect([...emitted].filter((code) => !contract.codes.includes(code))).toEqual([]);
  });

  it('names every refusal cause the server carries as a reason', () => {
    const contract = JSON.parse(readFileSync(CONTRACT, 'utf8')) as { detailReasons: string[] };
    const reasons = new Set<string>();
    for (const file of filesUnder(SRC)) {
      const text = readFileSync(file, 'utf8');
      // Only the refusals that name their cause for a person. A field's own reason (a password that
      // is too short, a phone that cannot be read) travels in its field map and is translated through
      // the field-reason table, which has its own guard.
      for (const match of text.matchAll(/forbiddenBecause\(\s*'([a-z_]+)'/g)) reasons.add(match[1] as string);
    }
    expect(reasons.size).toBeGreaterThan(0);
    expect([...reasons].filter((reason) => !contract.detailReasons.includes(reason))).toEqual([]);
  });

  it('names every code the error handler answers with', () => {
    const contract = JSON.parse(readFileSync(CONTRACT, 'utf8')) as { codes: string[] };
    const handler = readFileSync(resolve(SRC, 'interfaces/http/error-handler.ts'), 'utf8');
    const handled = new Set([...handler.matchAll(/code: '([a-z_]+)'/g)].map((m) => m[1] as string));
    expect([...handled].filter((code) => !contract.codes.includes(code))).toEqual([]);
  });
});
