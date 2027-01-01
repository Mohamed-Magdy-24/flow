import { describe, expect, it } from 'vitest';
import { siteFilterAfterAdd } from './archiveAddTarget';

/**
 * His bug report: a record was added and the page still said "Nothing in the archive yet". The list is
 * filtered to the person's active location, and the add form lets him file under any location he may
 * file in - so a record filed elsewhere existed and was invisible.
 */
describe('the archive follows a record filed under another location', () => {
  it('moves the filter to the location the record was filed under', () => {
    expect(siteFilterAfterAdd('site-a', 'site-b')).toBe('site-b');
  });

  it('leaves the filter alone when the record is in the location already shown', () => {
    expect(siteFilterAfterAdd('site-a', 'site-a')).toBeNull();
  });

  it('leaves the filter alone when the page shows every location, or the answer names none', () => {
    expect(siteFilterAfterAdd('', 'site-b')).toBeNull();
    expect(siteFilterAfterAdd('site-a', undefined)).toBeNull();
    expect(siteFilterAfterAdd('site-a', null)).toBeNull();
  });
});
