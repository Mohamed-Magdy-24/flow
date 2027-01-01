import { describe, expect, it } from 'vitest';
import { TAX_SUBTYPES, isKnownSubtype, subtypesFor } from './etaTaxSubtypes';

describe('the tax subtypes the authority publishes', () => {
  it('gives each tax type only its own subtypes, in the SDK code table', () => {
    expect(subtypesFor('T1').map((s) => s.code)).toEqual(['V001', 'V002', 'V003', 'V004', 'V005', 'V006', 'V007', 'V008', 'V009', 'V010']);
    expect(subtypesFor('T4').map((s) => s.code)).toContain('W009');
    expect(subtypesFor('T9').map((s) => s.code)).toEqual(['SC01', 'SC02']);
    // A type the SDK gives no subtypes for offers none, rather than another type's.
    expect(subtypesFor('T99')).toEqual([]);
  });

  it('knows a subtype whatever type it belongs to, and carries both languages', () => {
    expect(isKnownSubtype('W015')).toBe(true);
    expect(isKnownSubtype('ZZ99')).toBe(false);
    for (const subtype of TAX_SUBTYPES) {
      expect(subtype.en.length).toBeGreaterThan(0);
      expect(subtype.ar.length).toBeGreaterThan(0);
    }
  });
});
