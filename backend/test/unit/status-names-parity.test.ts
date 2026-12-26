import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { STATUS_NAMES, seededStatusName, statusWords } from '../../src/domain/document-statuses.js';
import { OPTION_NAMES, optionName } from '../../src/domain/form-schema.js';

/**
 * The status words live in the domain, because the printed sheet and the PDF are drawn on the server
 * and cannot read a browser dictionary. The web repeats them for the screen. This test holds the two
 * together, so a status renamed on one side cannot quietly print two different words for one paper.
 */
const webDictionary = (lang: 'en' | 'ar'): Record<string, string> => {
  const dir = path.resolve(path.dirname(new URL(import.meta.url).pathname), `../../../web/src/i18n/${lang}_parts`);
  const status: Record<string, string> = {};
  for (const f of readdirSync(dir).sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))) {
    const parsed = JSON.parse(readFileSync(path.join(dir, f), 'utf8')) as { status?: Record<string, string> };
    Object.assign(status, parsed.status ?? {});
  }
  return status;
};

describe('one paper, one description of its status', () => {
  it('gives the PDF and the sheet the same words when nobody has named the status', () => {
    // The PDF used to fall back to the raw code (IN_REVIEW) while the sheet fell back to its dictionary.
    // Both now read this list, which the web dictionary is held to by the test below.
    for (const lang of ['en', 'ar'] as const) {
      expect(statusWords('IN_REVIEW', lang)).toBe(STATUS_NAMES.IN_REVIEW![lang]);
      expect(statusWords('STAGE_2', lang)).toBe(lang === 'ar' ? 'المرحلة 2' : 'Stage 2');
    }
  });

  it('seeds a stage as the review it is rather than its number', () => {
    expect(seededStatusName('STAGE_2', 'en')).toBe('In review');
    expect(seededStatusName('STAGE_2', 'ar')).toBe('قيد المراجعة');
    expect(seededStatusName('APPROVED', 'ar')).toBe(STATUS_NAMES.APPROVED!.ar);
    // A code nobody knows is seeded with no name, so it keeps the honest synthesised fallback.
    expect(seededStatusName('SOMETHING_ELSE', 'en')).toBeNull();
  });

  it('names in the migration the same statuses the seed names', () => {
    const sql = readFileSync(path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../migrations/086_status_default_names.sql'), 'utf8');
    for (const code of ['DRAFT', 'APPROVED', 'PAID', 'CANCELLED', 'RETURNED', 'RETURNED_TO_ADMIN', 'AT_PURCHASING']) {
      expect(sql).toContain(`('${code}'`);
      expect(seededStatusName(code, 'en')).not.toBeNull();
    }
    // Only unnamed rows are touched, and a stage reads as a review.
    expect(sql).toContain('name_en IS NULL');
    expect(sql).toContain('In review');
  });
});

describe('a configured option prints its name, not its stored token', () => {
  it('prints the words the screen shows, in both languages', () => {
    const en = { forms: { options: webDictionaryForms('en') } };
    const ar = { forms: { options: webDictionaryForms('ar') } };
    for (const [value, names] of Object.entries(OPTION_NAMES)) {
      expect(en.forms.options[value], `option ${value} is missing on the web`).toBe(names.en);
      expect(ar.forms.options[value], `option ${value} is missing on the web`).toBe(names.ar);
    }
  });

  it('puts the tanween on the letter it belongs to, by codepoint', () => {
    // A word can be one mark away from wrong and still compare equal as a key. The fathatan in نقدًا
    // belongs after the dal (U+062F) and before the alif (U+0627); on the qaf it reads as a different
    // word. Asserting the sequence catches a mark typed in the wrong order.
    const cash = OPTION_NAMES.cash!.ar;
    expect([...cash].map((c) => c.codePointAt(0))).toEqual([0x0646, 0x0642, 0x062f, 0x064b, 0x0627]);
  });

  it('never falls back to the raw value for an option nobody has named', () => {
    expect(optionName('cash', 'ar')).toBe('نقدًا');
    expect(optionName('cash', 'en')).toBe('Cash');
    expect(optionName('crypto', 'en')).toBeNull();
  });
});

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

function webDictionaryForms(lang: 'en' | 'ar'): Record<string, string> {
  const dir = path.resolve(path.dirname(new URL(import.meta.url).pathname), `../../../web/src/i18n/${lang}_parts`);
  const options: Record<string, string> = {};
  for (const f of readdirSync(dir).sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))) {
    const parsed = JSON.parse(readFileSync(path.join(dir, f), 'utf8')) as { forms?: { options?: Record<string, string> } };
    Object.assign(options, parsed.forms?.options ?? {});
  }
  return options;
}
