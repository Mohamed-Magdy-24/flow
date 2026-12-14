import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import { appLocale } from '../../shared/format';
import { InvoiceDateField } from './InvoiceDateField';

/**
 * The invoice date field, as a person meets it before they type anything.
 *
 * A native date input writes its own placeholder from the element's `lang`, not from the page, so an
 * Arabic screen was showing mm/dd/yyyy with Western digits. The field now carries the reader's
 * language on the element itself, and both languages read day-first, as the rest of the product does.
 */
afterEach(cleanup);

describe('the invoice date field', () => {
  it.each([
    ['ar', 'ar-EG'],
    ['en', 'en-GB'],
  ])('renders its own language for %s, so the browser writes a day-first placeholder', async (language, expected) => {
    await i18n.changeLanguage(language);
    render(<InvoiceDateField label="Invoice date" value="2026-12-10" onChange={() => undefined} />);
    const input = screen.getByLabelText('Invoice date');
    expect(input).toHaveAttribute('type', 'date');
    expect(input).toHaveAttribute('lang', expected);
    // The value stays a machine date, and the field reads left to right.
    expect(input).toHaveAttribute('dir', 'ltr');
    expect((input as HTMLInputElement).value).toBe('2026-12-10');
  });

  it('takes its language from the app\'s own locale, which is day-first in both languages', () => {
    for (const language of ['en', 'ar']) {
      const tag = appLocale(language);
      expect(tag).not.toBe('en-US');
      expect(['en-GB', 'ar-EG']).toContain(tag);
    }
  });

  it('follows a language change without being remounted', async () => {
    await i18n.changeLanguage('en');
    render(<InvoiceDateField label="Invoice date" value="2026-12-10" onChange={() => undefined} />);
    expect(screen.getByLabelText('Invoice date')).toHaveAttribute('lang', 'en-GB');
    await act(async () => {
      await i18n.changeLanguage('ar');
    });
    expect(screen.getByLabelText('Invoice date')).toHaveAttribute('lang', 'ar-EG');
  });
});
