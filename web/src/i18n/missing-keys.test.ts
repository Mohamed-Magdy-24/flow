import { describe, expect, it, vi } from 'vitest';
import i18n from './index';
import { arJson as ar, enJson as en } from './resources';

/**
 * A screen must never print a dictionary key.
 *
 * The e-invoice send record rendered its answer badge with `eta.outcome.${outcome}` while the
 * dictionary only had `eta.outcome` (the column header), so both languages showed the literal text
 * "eta outcome accepted" - Latin text in the middle of an Arabic table. These tests hold the two
 * halves of the fix: the three keys exist in both languages, and a key that does not exist falls back
 * to a neutral phrase instead of being printed.
 */
const OUTCOMES = ['accepted', 'rejected', 'failed'] as const;

describe('the send record answer badge', () => {
  it.each(['en', 'ar'] as const)('reads a real word in %s for every outcome', async (lng) => {
    await i18n.changeLanguage(lng);
    for (const outcome of OUTCOMES) {
      const text = i18n.t(`eta.outcome.${outcome}`);
      expect(text).not.toContain('eta.outcome');
      expect(text.trim().length).toBeGreaterThan(0);
    }
    expect(i18n.t('eta.outcome.accepted')).toBe(lng === 'ar' ? 'مقبول' : 'Accepted');
    expect(i18n.t('eta.outcome.rejected')).toBe(lng === 'ar' ? 'مرفوض' : 'Rejected');
    expect(i18n.t('eta.outcome.failed')).toBe(lng === 'ar' ? 'فشل' : 'Failed');
  });

  it.each(['en', 'ar'] as const)('has a header that is not the outcome namespace itself in %s', async (lng) => {
    await i18n.changeLanguage(lng);
    const header = i18n.t('eta.outcomeLabel');
    expect(header).not.toContain('eta.outcomeLabel');
    expect(typeof header).toBe('string');
    expect(header).not.toBe(i18n.t('eta.outcome.accepted'));
  });

  it('keeps every outcome in both dictionaries, so neither language falls back to English', () => {
    for (const dictionary of [en, ar]) {
      const eta = dictionary.eta as {[key: string]: unknown};
      expect(typeof eta.outcomeLabel).toBe('string');
      const outcome = eta.outcome as {[key: string]: string};
      for (const key of OUTCOMES) expect(typeof outcome[key]).toBe('string');
    }
  });
});

describe('a missing key', () => {
  it.each(['en', 'ar'] as const)('is never printed in %s, and is named in the console', async (lng) => {
    await i18n.changeLanguage(lng);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const text = i18n.t('eta.thisKeyDoesNotExist');
      expect(text).not.toContain('eta.thisKeyDoesNotExist');
      expect(text).toBe(lng === 'ar' ? 'غير متوفر' : 'Not available');
      expect(warn.mock.calls.map((c) => String(c[0])).join('\n')).toContain('eta.thisKeyDoesNotExist');
    } finally {
      warn.mockRestore();
    }
  });
});

/**
 * A missing key with a defaultValue keeps it. The audit line passes a humanised field name as the
 * defaultValue for a field nobody has labelled, and a fallback that returns its neutral phrase for
 * every missing key turns that name into a dash - which is how "Handover window" became "Not available"
 * on the merged tree. Only a key with nothing behind it goes neutral.
 */
describe('a missing key that arrives with a defaultValue', () => {
  it.each(['en', 'ar'] as const)('keeps the defaultValue in %s', async (lng) => {
    await i18n.changeLanguage(lng);
    expect(i18n.t('audit.field.aFieldNobodyHasLabelled', { defaultValue: 'Handover window' })).toBe('Handover window');
  });

  it.each(['en', 'ar'] as const)('goes neutral when there is nothing behind it in %s', async (lng) => {
    await i18n.changeLanguage(lng);
    const text = i18n.t('audit.field.aFieldNobodyHasLabelledAndNoDefault');
    expect(text).not.toContain('audit.field');
    expect(text.trim().length).toBeGreaterThan(0);
  });
});
