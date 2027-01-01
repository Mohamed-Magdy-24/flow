import { describe, expect, it } from 'vitest';
import { showsReportDownloads } from './productivityDto';

/**
 * Reports and tools is open to every signed-in person, but its report downloads are not: the server
 * refuses them without the capability, so the buttons must not be offered either.
 */
describe('the report downloads follow the capability that closes them', () => {
  it('offers them to a person who may export reports', () => {
    expect(showsReportDownloads((a) => a === 'reports.export')).toBe(true);
  });

  it('offers nothing to a person who may not', () => {
    expect(showsReportDownloads(() => false)).toBe(false);
  });
});
