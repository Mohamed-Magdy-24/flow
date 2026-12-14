import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import i18n from '../i18n';
import { DateFieldValue, DateText, TimeText } from './DateText';
import { formatDate } from './format';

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

  it('reads day first with Latin digits in Arabic', async () => {
    await i18n.changeLanguage('ar');
    render(<DateText value="2026-12-14T09:00:00.000Z" />);
    const text = screen.getByText(/2026/);
    expect(text.textContent).toMatch(/14/);
    expect(text.textContent).toMatch(/12/);
    // One numeral system for the whole product: no Arabic-Indic digit survives in a date.
    expect(text.textContent).not.toMatch(/[\u0660-\u0669]/);
  });

  it('drops the marks that would put the year first inside the run', async () => {
    await i18n.changeLanguage('ar');
    render(<DateText value="2026-12-31T00:00:00.000Z" />);
    const text = screen.getByText(/2026/);
    // No right-to-left mark survives: inside a left-to-right run it reorders the groups.
    expect(text.textContent).not.toMatch(/[\u200E\u200F]/);
    // The first group the reader meets is the day, not the year.
    expect(text.textContent!.split('/')[0]).toBe('31');
  });

  it('puts the clock on the same digits as the dates', async () => {
    await i18n.changeLanguage('ar');
    // Anchored on the run, not on the am/pm word: which of the two words a clock carries depends on the
    // zone the test machine is in, and this test is about the digits.
    const { container } = render(<TimeText value="2026-12-14T11:58:00.000Z" />);
    const text = container.querySelector('[data-date-run]')!;
    // Latin digits, the same system the dates on the screen use.
    expect(text.textContent).toMatch(/[0-9]/);
    expect(text.textContent).not.toMatch(/[\u0660-\u0669]/);
    expect(text.getAttribute('dir')).toBe('ltr');
  });

  it('lays the run out left to right so the bidi algorithm cannot reverse it', async () => {
    await i18n.changeLanguage('ar');
    render(<DateText value="2026-12-14T09:00:00.000Z" />);
    const text = screen.getByText(/2026/);
    expect(text.getAttribute('dir')).toBe('ltr');
    expect(text.getAttribute('data-date-run')).toBe('true');
    expect((text as HTMLElement).style.direction).toBe('ltr');
    expect((text as HTMLElement).style.unicodeBidi).toBe('isolate');
  });

  it('keeps the clock inside the same isolated run as the date', async () => {
    await i18n.changeLanguage('ar');
    render(<DateText value="2026-12-14T09:00:00.000Z" withTime />);
    const text = screen.getByText(/2026/);
    // One run, so the time cannot sit on the wrong side of the date.
    expect(text.textContent).toMatch(/2026/);
    expect(text.getAttribute('dir')).toBe('ltr');
  });

  it('formats a date-typed field value as the day it is, without shifting it', async () => {
    await i18n.changeLanguage('en');
    render(<DateFieldValue value="2026-12-31" />);
    expect(screen.getByText('31 Dec 2026')).toBeInTheDocument();
  });

  it("keeps a bare day the day it names, whatever the reader's zone", () => {
    // The value is a calendar day, so it is pinned: 31 Dec is 31 Dec in Cairo and in New York.
    expect(formatDate('2026-12-31', 'en-GB')).toBe('31 Dec 2026');
    expect(formatDate('2026-01-01', 'en-GB')).toBe('1 Jan 2026');
  });

  it("reads an instant in the reader's own zone, not in UTC", async () => {
    await i18n.changeLanguage('en');
    // A paper decided at 00:30 in Cairo is written 22:30 UTC the day before. It has to read as the
    // morning it was decided, so an instant goes through the local formatter rather than the UTC pin.
    const instant = '2026-12-14T22:30:00.000Z';
    const local = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date(instant));
    render(<DateText value={instant} />);
    expect(screen.getByText(local)).toBeInTheDocument();
  });

  it('adds the seconds on the one screen where two events share a minute', async () => {
    await i18n.changeLanguage('en');
    const { container } = render(<DateText value="2026-12-14T09:05:07.000Z" withTime seconds />);
    expect(container.textContent).toMatch(/\d{1,2}:\d{2}:\d{2}/);
  });

  it('renders nothing at all when there is no date', async () => {
    const { container } = render(<DateText value={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
