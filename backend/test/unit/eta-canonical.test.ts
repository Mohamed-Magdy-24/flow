import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { canonicalHash, canonicalize } from '../../src/domain/eta/canonical.js';

const fixture = (name: string) => readFileSync(join(__dirname, '../fixtures/eta', name), 'utf8');

describe('ETA canonical serialization', () => {
  /**
   * ETA publishes a worked example: one-doc.json and the string it serializes to before hashing.
   * Reproducing that string byte for byte is the strongest check available offline that the bytes
   * Flow asks a token to sign are the bytes ETA will check the signature against.
   */
  it("reproduces ETA's own published serialization byte for byte", () => {
    const document = fixture('one-doc.json');
    const expected = fixture('one-doc-serialized.txt').trim();
    expect(canonicalize(document)).toBe(expected);
  });

  it('keeps a number exactly as the sender wrote it', () => {
    expect(canonicalize('{"a":0.0,"b":10.50,"c":5}')).toBe('"A""0.0""B""10.50""C""5"');
  });

  it('repeats the array name before every element', () => {
    expect(canonicalize('{"lines":[{"x":1},{"x":2}],"tags":["a","b"]}')).toBe(
      '"LINES""LINES""X""1""LINES""X""2""TAGS""TAGS""a""TAGS""b"',
    );
  });

  it('upper-cases names and keeps values as they are', () => {
    expect(canonicalize('{"mixedCase":"Value"}')).toBe('"MIXEDCASE""Value"');
  });

  it('hashes the canonical text, and the hash changes when a value changes', () => {
    const a = canonicalHash('{"a":1}');
    const b = canonicalHash('{"a":2}');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
    // Whitespace outside the values is not part of the hash: ETA's canonical form ignores it.
    expect(canonicalHash('{ "a" : 1 }')).toBe(a);
  });

  it('refuses something that is not a JSON object', () => {
    expect(() => canonicalize('[1,2]')).toThrow();
    expect(() => canonicalize('{"a":}')).toThrow();
  });
});
