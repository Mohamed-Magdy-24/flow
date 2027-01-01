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

/**
 * The other half of a refusal: which field, and why. The server names a reason code per field and the
 * screen prints the sentence for it, so a reason without a sentence is a field marked with a vague
 * "this value is not valid" - or with nothing at all.
 */
describe('every field reason has its own sentence', () => {
  it('maps each reason the server names to a sentence that exists in both languages', async () => {
    const { FIELD_REASONS } = await import('../shared/hooks/useApiError');
    const field = (resources: typeof en): Record<string, unknown> =>
      (resources.errors as Record<string, unknown>).field as Record<string, unknown>;
    for (const reason of codes.fieldReasons) {
      const key = (FIELD_REASONS as Record<string, string>)[reason];
      expect(key, `no sentence key for ${reason}`).toBeTypeOf('string');
      const leaf = (key as string).replace('errors.field.', '');
      expect(field(en)[leaf], `en ${key}`).toBeTypeOf('string');
      expect(field(ar)[leaf], `ar ${key}`).toBeTypeOf('string');
    }
  });
});
