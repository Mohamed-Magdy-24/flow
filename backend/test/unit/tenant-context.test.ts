import { describe, expect, it } from 'vitest';
import { currentTenant, runWithTenant, tenantSiteGuc } from '../../src/infrastructure/db/tenant-context.js';

describe('tenant context', () => {
  it('is empty outside a request', () => {
    expect(currentTenant()).toBeUndefined();
    expect(tenantSiteGuc(undefined)).toBe('');
  });
  it('carries site ids and encodes the GUC', () => {
    runWithTenant({ userId: 'u1', siteIds: ['a', 'b'] }, () => {
      expect(currentTenant()?.userId).toBe('u1');
      expect(tenantSiteGuc(currentTenant())).toBe('a,b');
    });
    expect(tenantSiteGuc({ userId: 'u1', siteIds: 'all' })).toBe('*');
  });
});
