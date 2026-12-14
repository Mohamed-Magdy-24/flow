import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import { DateField, isoFromTyped, padDayFirst } from './DateField';

/**
 * The date field as the reader meets it. A native date input draws mm/dd/yyyy from the browser's own
 * locale whatever the page says, so the visible placeholder has to come from us, in the reader's
 * language, and a typed day-first value has to reach the wire as the ISO day it means.
 */
afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('DateField', () => {
  it('draws an English placeholder from the dictionary, day first', async () => {
    await i18n.changeLanguage('en');
    render(<DateField label="Date" value="" onChange={() => undefined} />);
    const input = screen.getByPlaceholderText('dd/mm/yyyy');
    expect(input.getAttribute('placeholder')).toBe('dd/mm/yyyy');
    // Not the browser's own order: mm/dd is the defect this field exists to remove.
    expect(input.getAttribute('placeholder')).not.toMatch(/mm\/dd/);
  });

  it('draws a real Arabic placeholder in Arabic, not a transliteration', async () => {
    await i18n.changeLanguage('ar');
    render(<DateField label="Date" value="" onChange={() => undefined} />);
    expect(screen.getByPlaceholderText('يوم/شهر/سنة')).toBeTruthy();
  });

  it('lands a typed day-first value on the wire as ISO', async () => {
    await i18n.changeLanguage('en');
    const onChange = vi.fn();
    render(<DateField label="Date" value="" onChange={onChange} />);
    fireEvent.change(screen.getByPlaceholderText('dd/mm/yyyy'), { target: { value: '12/09/2026' } });
    expect(onChange).toHaveBeenCalledWith('2026-09-12');
  });

  it('takes the same day typed in Arabic-Indic digits', async () => {
    await i18n.changeLanguage('ar');
    const onChange = vi.fn();
    render(<DateField label="Date" value="" onChange={onChange} />);
    fireEvent.change(screen.getByPlaceholderText('يوم/شهر/سنة'), { target: { value: '١٢/٠٩/٢٠٢٦' } });
    expect(onChange).toHaveBeenCalledWith('2026-09-12');
  });

  it('shows the chosen day the way its placeholder promises, never as ISO', async () => {
    await i18n.changeLanguage('en');
    render(<DateField label="Date" value="2026-09-12" onChange={() => undefined} />);
    const shown = (screen.getAllByRole('textbox')[0] as HTMLInputElement).value;
    expect(shown).toBe('12/09/2026');
    expect(shown).not.toContain('2026-09-12');
  });

  it('shows a chosen day padded in Arabic-Indic digits for an Arabic reader', async () => {
    await i18n.changeLanguage('ar');
    render(<DateField label="Date" value="2026-09-02" onChange={() => undefined} />);
    expect((screen.getAllByRole('textbox')[0] as HTMLInputElement).value).toBe('٠٢/٠٩/٢٠٢٦');
  });

  it('shows the value padded to the two digits its placeholder promises', async () => {
    await i18n.changeLanguage('en');
    render(<DateField label="Date" value="" onChange={() => undefined} />);
    const input = screen.getByPlaceholderText('dd/mm/yyyy') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '12/9/2026' } });
    expect(input.value).toBe('12/09/2026');
    expect(padDayFirst('1/2/2026')).toBe('01/02/2026');
    expect(padDayFirst('١٢/٩/٢٠٢٦')).toBe('١٢/٠٩/٢٠٢٦');
    // Half a day is never rewritten under the person typing it.
    expect(padDayFirst('12/9')).toBe('12/9');
  });

  it('never invents a day that does not exist', () => {
    expect(isoFromTyped('31/02/2026')).toBeNull();
    expect(isoFromTyped('12/09')).toBeNull();
    expect(isoFromTyped('12/09/2026')).toBe('2026-09-12');
  });

  it('keeps the picker: a hidden native date input still carries the value as ISO', async () => {
    await i18n.changeLanguage('en');
    const onChange = vi.fn();
    const { container } = render(<DateField label="Date" value="" onChange={onChange} />);
    const native = container.querySelector('input[type="date"]') as HTMLInputElement;
    expect(native).toBeTruthy();
    fireEvent.change(native, { target: { value: '2026-09-12' } });
    expect(onChange).toHaveBeenCalledWith('2026-09-12');
  });

  it('shows a typed day in the reader\'s digits, whichever keyboard typed it', async () => {
    // The paper form showed 14/12/2026 in an Arabic field while the same value rendered ٢١/١٢/٢٠٢٦ when it
    // came from the server: the field converted only Arabic-Indic input. One screen wired the component and
    // another did not, so the test lives on the component.
    await i18n.changeLanguage('ar');
    const onChange = vi.fn();
    render(<DateField label="Date" value="" onChange={onChange} />);
    const input = screen.getByPlaceholderText('يوم/شهر/سنة');
    fireEvent.change(input, { target: { value: '14/12/2026' } });
    expect((input as HTMLInputElement).value).toBe('١٤/١٢/٢٠٢٦');
    expect(onChange).toHaveBeenLastCalledWith('2026-12-14');
  });

  it('keeps a typed day in Latin digits in English', async () => {
    await i18n.changeLanguage('en');
    const onChange = vi.fn();
    render(<DateField label="Date" value="" onChange={onChange} />);
    const input = screen.getByPlaceholderText('dd/mm/yyyy');
    fireEvent.change(input, { target: { value: '14/12/2026' } });
    expect((input as HTMLInputElement).value).toBe('14/12/2026');
    expect(onChange).toHaveBeenLastCalledWith('2026-12-14');
  });
});
