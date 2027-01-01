import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { parse } from '../../src/interfaces/http/validation.js';

/**
 * A refusal has to name what it refused.
 *
 * The document-type update schema is strict, so sending the read shape back to it fails on the type's own
 * code - a field that is fixed at creation. The refusal used to read fields:{_: "unrecognized_keys"}, which
 * tells a person nothing they can act on.
 */
describe('parse', () => {
  const schema = z.object({ nameEn: z.string(), code: z.string() }).strict();

  it('names the key a strict schema refused', () => {
    try {
      parse(schema, { nameEn: 'Voucher', code: 'CDV', extra: 1 });
      throw new Error('should have thrown');
    } catch (e) {
      const err = e as { message: string; fields?: Record<string, string> };
      expect(err.message).toContain('Unknown field: extra');
      expect(err.fields?.extra).toBe('unrecognized_key');
    }
  });

  it('names several', () => {
    try {
      parse(schema, { nameEn: 'Voucher', a: 1, b: 2 });
      throw new Error('should have thrown');
    } catch (e) {
      expect((e as { message: string }).message).toContain('Unknown fields: a, b');
    }
  });

  it('still reports a missing or invalid field by its path', () => {
    try {
      parse(schema, { nameEn: 5 });
      throw new Error('should have thrown');
    } catch (e) {
      const err = e as { message: string; fields?: Record<string, string> };
      // The sentence names every refused value, so a person knows how many fields to look at.
      expect(err.message).toBe('2 values need fixing: nameEn, code. Each one says what is wrong.');
      expect(err.fields?.nameEn).toBeDefined();
    }
  });
});
