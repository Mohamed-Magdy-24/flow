import { describe, expect, it } from 'vitest';
import * as state from '../../src/domain/document-state.js';

const base = { creatorId: 'u1', currentStep: null, revision: 1 };

describe('treasury payment state', () => {
  it('moves an approved document to PAID', () => {
    const t = state.pay({ ...base, status: 'APPROVED' });
    expect(t.status).toBe('PAID');
    expect(t.handoverKind).toBe('pay');
  });

  it('refuses payment for any document that is not approved', () => {
    for (const status of ['DRAFT', 'IN_REVIEW', 'AT_PURCHASING', 'RETURNED', 'CANCELLED', 'PAID'] as const) {
      expect(() => state.pay({ ...base, status })).toThrow();
    }
  });
});
