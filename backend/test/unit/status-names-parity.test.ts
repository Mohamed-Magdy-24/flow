import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { STATUS_NAMES } from '../../src/domain/document-statuses.js';

/**
 * The status words live in the domain, because the printed sheet and the PDF are drawn on the server
 * and cannot read a browser dictionary. The web repeats them for the screen. This test holds the two
 * together, so a status renamed on one side cannot quietly print two different words for one paper.
 */
const webDictionary = (lang: 'en' | 'ar'): Record<string, string> => {
  const file = path.resolve(path.dirname(new URL(import.meta.url).pathname), `../../../web/src/i18n/${lang}.json`);
  const parsed = JSON.parse(readFileSync(file, 'utf8')) as { status: Record<string, string> };
  return parsed.status;
};

describe('the status words the server prints', () => {
  it('are the words the screen shows, in both languages', () => {
    const en = webDictionary('en');
    const ar = webDictionary('ar');
    for (const [code, names] of Object.entries(STATUS_NAMES)) {
      expect(en[code], `English status ${code} is missing on the web`).toBe(names.en);
      expect(ar[code], `Arabic status ${code} is missing on the web`).toBe(names.ar);
    }
  });
});
