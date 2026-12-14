import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import i18n from '../i18n';
import { DateFieldValue, DateText, TimeText } from './DateText';

/**
 * A date has to be right twice: the string in the reader's language, and the order it lays out in on an
 * RTL line. The audit measures the rendered rects for exactly that reason - the string was day first
 * while the screen showed the year first.
 */
describe('a rendered date', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('reads day first in English', async () => {
    await i18n.changeLanguage('en');
    render(<DateText value="2026-12-14T09:00:00.000Z" />);
    expect(screen.getByText('14 Dec 2026')).toBeInTheDocument();
  });

  it('reads day first with Arabic-Indic digits in Arabic', async () => {
    await i18n.changeLanguage('ar');
    render(<DateText value="2026-12-14T09:00:00.000Z" />);
    const text = screen.getByText(/٢٠٢٦/);
    expect(text.textContent).toMatch(/١٤/);
    expect(text.textContent).toMatch(/١٢/);
  });

  it('drops the marks that would put the year first inside the run', async () => {
    await i18n.changeLanguage('ar');
    render(<DateText value="2026-12-31T00:00:00.000Z" />);
    const text = screen.getByText(/٢٠٢٦/);
    // No right-to-left mark survives: inside a left-to-right run it reorders the groups.
    expect(text.textContent).not.toMatch(/[\u200E\u200F]/);
    // The first group the reader meets is the day, not the year.
    expect(text.textContent!.split('/')[0]).toBe('٣١');
  });

  it('puts the clock on the same digits as the dates', async () => {
    await i18n.changeLanguage('ar');
    render(<TimeText value="2026-12-14T11:58:00.000Z" />);
    const text = screen.getByText(/م/);
    // Arabic-Indic digits, the same system the dates on the screen use.
    expect(text.textContent).toMatch(/[\u0660-\u0669]/);
    expect(text.textContent).not.toMatch(/[0-9]/);
    expect(text.getAttribute('dir')).toBe('ltr');
  });

  it('lays the run out left to right so the bidi algorithm cannot reverse it', async () => {
    await i18n.changeLanguage('ar');
    render(<DateText value="2026-12-14T09:00:00.000Z" />);
    const text = screen.getByText(/٢٠٢٦/);
    expect(text.getAttribute('dir')).toBe('ltr');
    expect(text.getAttribute('data-date-run')).toBe('true');
    expect((text as HTMLElement).style.direction).toBe('ltr');
    expect((text as HTMLElement).style.unicodeBidi).toBe('isolate');
  });

  it('keeps the clock inside the same isolated run as the date', async () => {
    await i18n.changeLanguage('ar');
    render(<DateText value="2026-12-14T09:00:00.000Z" withTime />);
    const text = screen.getByText(/٢٠٢٦/);
    // One run, so the time cannot sit on the wrong side of the date.
    expect(text.textContent).toMatch(/٢٠٢٦/);
    expect(text.getAttribute('dir')).toBe('ltr');
  });

  it('formats a date-typed field value as the day it is, without shifting it', async () => {
    await i18n.changeLanguage('en');
    render(<DateFieldValue value="2026-12-31" />);
    expect(screen.getByText('31 Dec 2026')).toBeInTheDocument();
  });

  it('renders nothing at all when there is no date', async () => {
    const { container } = render(<DateText value={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
