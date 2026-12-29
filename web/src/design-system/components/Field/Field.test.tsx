import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Input, Select, Textarea } from './Field';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => ({ 'common.required': 'Required', 'common.optional': 'Optional' })[key] ?? key,
    i18n: { language: 'en' },
  }),
}));

describe('required and optional marking', () => {
  it('marks a required field with an asterisk and announces it', () => {
    render(<Input label="Full name" required value="" onChange={() => undefined} />);
    expect(screen.getByText('*')).toBeInTheDocument();
    const field = screen.getByLabelText('Full name');
    expect(field).toHaveAttribute('aria-required', 'true');
  });

  it('labels an optional field in words and leaves it unannounced as required', () => {
    render(<Input label="Job title" optional value="" onChange={() => undefined} />);
    const optional = screen.getByText('Optional');
    const field = screen.getByLabelText('Job title');
    expect(field).not.toHaveAttribute('aria-required');
    expect(field).toHaveAttribute('aria-describedby', expect.stringContaining(optional.id));
  });

  it('keeps the accessible name of the field exactly its label', () => {
    render(<Input label="Department" optional value="" onChange={() => undefined} />);
    expect(screen.getByLabelText('Department')).toBeInTheDocument();
  });

  it('carries the same marking on a select and a textarea', () => {
    render(
      <>
        <Select label="Department" required value="" onChange={() => undefined}>
          <option value="">None</option>
        </Select>
        <Textarea label="Note" optional value="" onChange={() => undefined} />
      </>,
    );
    expect(screen.getByLabelText('Department')).toHaveAttribute('aria-required', 'true');
    expect(screen.getByLabelText('Note')).not.toHaveAttribute('aria-required');
    expect(screen.getByText('Optional')).toBeInTheDocument();
  });

  it('shows only the required marking when a field is marked both ways', () => {
    render(<Input label="Code" required optional value="" onChange={() => undefined} />);
    expect(screen.getByText('*')).toBeInTheDocument();
    expect(screen.queryByText('Optional')).toBeNull();
  });
});
