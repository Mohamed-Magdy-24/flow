import { describe, expect, it } from 'vitest';
import { documentFilterParams } from '../../src/domain/document-filters.js';

describe('document filter vocabulary', () => {
  it('accepts the full filter set the list and a saved filter share', () => {
    const parsed = documentFilterParams.parse({
      q: 'delta',
      status: 'IN_REVIEW',
      type: 'CDV',
      sort: 'waiting',
      createdFrom: '2026-12-01',
      createdTo: '2026-12-15',
      amountMin: '100.50',
      amountMax: '2000',
      currency: 'EGP',
      creatorId: '00000000-0000-4000-8000-000000000001',
      handlerId: '00000000-0000-4000-8000-000000000002',
      siteId: '00000000-0000-4000-8000-000000000003',
    });
    expect(parsed.amountMax).toBe('2000');
  });

  it('refuses unknown keys, unreal dates and reversed ranges', () => {
    expect(documentFilterParams.safeParse({ payee: 'Delta' }).success).toBe(false);
    expect(documentFilterParams.safeParse({ createdFrom: '2026-02-30' }).success).toBe(false);
    expect(documentFilterParams.safeParse({ createdFrom: '15-12-2026' }).success).toBe(false);
    expect(documentFilterParams.safeParse({ createdFrom: '2026-12-15', createdTo: '2026-12-01' }).success).toBe(false);
    expect(documentFilterParams.safeParse({ amountMin: '2000.01', amountMax: '2000' }).success).toBe(false);
    expect(documentFilterParams.safeParse({ amountMin: '-5' }).success).toBe(false);
    expect(documentFilterParams.safeParse({ amountMin: '1.234' }).success).toBe(false);
    expect(documentFilterParams.safeParse({ currency: 'egp' }).success).toBe(false);
    expect(documentFilterParams.safeParse({ creatorId: 'not-a-uuid' }).success).toBe(false);
  });

  it('compares amount bounds exactly, to the cent', () => {
    expect(documentFilterParams.safeParse({ amountMin: '9999999999999999.99', amountMax: '9999999999999999.98' }).success).toBe(false);
    expect(documentFilterParams.safeParse({ amountMin: '100.5', amountMax: '100.50' }).success).toBe(true);
  });
});
