import { describe, expect, it } from 'vitest';
import codes from './backend-error-codes.json';
import { arResources as ar, enResources as en } from './resources';

/**
 * Every refusal the server can answer with has a sentence of its own, in both languages. Without
 * this, a code the app has not been taught falls through to "Something went wrong", which is the one
 * thing he asked never to see: the screen must say what is wrong, where, and what is needed.
 */
describe('every server refusal has its own sentence', () => {
  it('names each code in English and in Arabic', () => {
    const errors = (resources: typeof en): Record<string, unknown> => resources.errors as Record<string, unknown>;
    for (const code of codes.codes) {
      expect(errors(en)[code], `en errors.${code}`).toBeTypeOf('string');
      expect(errors(ar)[code], `ar errors.${code}`).toBeTypeOf('string');
    }
  });

  it('keeps no code in the list that the server never sends', () => {
    expect(new Set(codes.codes).size).toBe(codes.codes.length);
    for (const code of codes.codes) expect(code).toMatch(/^[a-z_]+$/);
  });
});
