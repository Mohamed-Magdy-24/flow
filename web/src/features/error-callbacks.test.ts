import { describe, expect, it } from 'vitest';

/**
 * A failure callback that answers with a sentence of its own drops whatever the server said. Six
 * did: autobuild and copy-cycle both said "autobuild failed" (the copy one even when the copy was
 * what failed), following a paper and making it recurring both said "failed", an avatar upload said
 * "the photo is too big" whatever the cause, and a NAV write said "refused" without saying why.
 * Every one now hands the error to useApiError, so the person reads the server's own reason; this
 * guard keeps it that way.
 */
const sources = import.meta.glob(['../**/*.ts', '../**/*.tsx', './**/*.ts', './**/*.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

describe('no failure callback answers with a sentence of its own', () => {
  it('scans the whole app, not an empty list', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(100);
  });

  it('hands every mutation error to the sentence the server named', () => {
    const offenders: string[] = [];
    for (const [path, text] of Object.entries(sources)) {
      if (path.includes('.test.')) continue;
      for (const match of text.matchAll(/onError:\s*\(\s*\)\s*=>/g)) offenders.push(`${path}: ${match[0]}`);
    }
    expect(offenders).toEqual([]);
  });
});
