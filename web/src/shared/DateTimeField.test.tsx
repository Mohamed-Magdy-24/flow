import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import { DateTimeField, dateTimeDisplay, isoFromTypedDateTime } from './DateTimeField';

/**
 * The day-and-time field as the reader meets it. Same defect as the date field and the same promise: the
 * placeholder and the digits come from the dictionary and the reader's language, never from the browser's
 * UI locale, and what reaches the wire is the browser's own ISO instant.
 */
afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('DateTimeField', () => {
  it('draws an English placeholder from the dictionary, day first, with a time', async () => {
    await i18n.changeLanguage('en');
    render(<DateTimeField label="Expires" value="" onChange={() => undefined} />);
    const input = screen.getByPlaceholderText('dd/mm/yyyy hh:mm');
    expect(input.getAttribute('placeholder')).toBe('dd/mm/yyyy hh:mm');
    // The native control's own order is the defect this field exists to remove.
    expect(input.getAttribute('placeholder')).not.toMatch(/mm\/dd/);
  });

  it('draws a real Arabic placeholder in Arabic', async () => {
    await i18n.changeLanguage('ar');
    render(<DateTimeField label="Expires" value="" onChange={() => undefined} />);
    expect(screen.getByPlaceholderText('يوم/شهر/سنة ساعة:دقيقة')).toBeTruthy();
  });

  it('keeps the native picker hidden beside the visible field', () => {
    const { container } = render(<DateTimeField label="Expires" value="" onChange={() => undefined} />);
    const native = container.querySelector('input[type="datetime-local"]');
    expect(native).toBeTruthy();
    expect(native!.getAttribute('aria-hidden')).toBe('true');
  });

  it('commits a typed day and time as an ISO instant', () => {
    const onChange = vi.fn();
    render(<DateTimeField label="Expires" value="" onChange={onChange} />);
    const input = screen.getByPlaceholderText('dd/mm/yyyy hh:mm');
    fireEvent.change(input, { target: { value: '5/1/2027 14:30' } });
    expect(onChange).toHaveBeenLastCalledWith('2027-01-05T14:30');
  });

  it('reads Arabic-Indic digits as the numbers they are, and shows them in Latin', () => {
    const onChange = vi.fn();
    render(<DateTimeField label="Expires" value="" onChange={onChange} />);
    const input = screen.getByPlaceholderText('dd/mm/yyyy hh:mm') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '٠٥/٠١/٢٠٢٧ ١٤:٣٠' } });
    expect(onChange).toHaveBeenLastCalledWith('2027-01-05T14:30');
    expect(input.value).not.toMatch(/[\u0660-\u0669]/);
  });

  it('shows a chosen instant padded, in Latin digits in both languages', () => {
    expect(dateTimeDisplay('2027-01-05T09:05')).toBe('05/01/2027 09:05');
    expect(dateTimeDisplay('2027-01-05T09:05')).not.toMatch(/[\u0660-\u0669]/);
  });

  it('refuses a day that does not exist rather than inventing one', () => {
    expect(isoFromTypedDateTime('31/02/2027 10:00')).toBeNull();
    expect(isoFromTypedDateTime('05/01/2027 24:00')).toBeNull();
    expect(isoFromTypedDateTime('05/01/2027')).toBeNull();
  });
});
