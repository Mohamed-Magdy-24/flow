import { describe, expect, it } from 'vitest';
import trackingEn from '../../i18n/en/tracking.json';

/**
 * His words: "'Who holds how many documents' is worded in a way the user does not understand - write it
 * in plain language." The heading sits above a list of people with a count each, so it says that.
 */
describe('the tracking headings say what the list under them is', () => {
  const strings = (trackingEn as unknown as { tracking: Record<string, string> }).tracking;

  it('names the holders list by what it shows', () => {
    expect(strings.loadTitle).toBe('Papers each person is holding now');
  });

  it('keeps the words "holds how many" out of the page', () => {
    for (const value of Object.values(strings)) {
      expect(String(value).toLowerCase()).not.toMatch(/holds how many/);
    }
  });
});
