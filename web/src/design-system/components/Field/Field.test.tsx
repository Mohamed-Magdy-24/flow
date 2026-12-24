import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Input } from './Field';

describe('Input: Arabic numerals and the keyboard Next key', () => {
  it('normalizes Arabic-Indic digits in a decimal field before the caller sees them', () => {
    const onChange = vi.fn();
    render(<Input label="Amount" inputMode="decimal" onChange={onChange} />);
    const input = screen.getByLabelText('Amount');
    fireEvent.change(input, { target: { value: '١٥٠٠٫٧٥' } });
    expect((input as HTMLInputElement).value).toBe('1500.75');
    expect(onChange).toHaveBeenCalled();
  });

  it('does not rewrite a plain text field', () => {
    render(<Input label="Summary" />);
    const input = screen.getByLabelText('Summary');
    fireEvent.change(input, { target: { value: 'فاتورة ١٢٣' } });
    expect((input as HTMLInputElement).value).toBe('فاتورة ١٢٣');
  });

  it('asks the on-screen keyboard for a Next action key by default', () => {
    render(<Input label="Summary" />);
    expect(screen.getByLabelText('Summary')).toHaveAttribute('enterkeyhint', 'next');
  });

  it('shows the inline error and marks the field invalid', () => {
    render(<Input label="Amount" inputMode="decimal" error="Enter a valid amount." />);
    const input = screen.getByLabelText('Amount');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid amount.');
    expect(input.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id);
  });
});
