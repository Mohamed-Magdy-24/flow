import { describe, expect, it } from 'vitest';
import type { AppConfig } from '../../src/config/env.js';
import { pageParams, wholeNumber } from '../../src/interfaces/http/validation.js';

const config = { pageSizeDefault: 20, pageSizeMax: 100, listTotalCap: 10000 } as AppConfig;

describe('page parameters', () => {
  it('accepts whole numbers only', () => {
    expect(wholeNumber('3', 1)).toBe(3);
    expect(wholeNumber('1.5', 1)).toBe(1);
    expect(wholeNumber('-2', 1)).toBe(1);
    expect(wholeNumber('abc', 1)).toBe(1);
    expect(wholeNumber(undefined, 7)).toBe(7);
  });

  it('keeps page and page size inside their bounds', () => {
    expect(pageParams(config, { page: '1.5', page_size: '2.9' })).toMatchObject({ page: 1, pageSize: 20, offset: 0 });
    expect(pageParams(config, { page: '3', page_size: '500' })).toMatchObject({ page: 3, pageSize: 100, offset: 200 });
    expect(pageParams(config, { page: '0', page_size: '0' })).toMatchObject({ page: 1, pageSize: 20 });
  });
});
