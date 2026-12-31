import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => ({ 'common.required': 'Required', 'common.optional': 'Optional' })[key] ?? key,
    i18n: { language: 'en' },
  }),
}));
import { SingleNameInput } from './SingleName';

describe('one name field', () => {
  it('asks for the name once, and one typed name fills both columns the data keeps', async () => {
    const onChange = vi.fn();
    render(<SingleNameInput label="Name" value={{ nameEn: '', nameAr: '' }} onChange={onChange} required />);
    // One field, not two: the screen no longer offers an English name and an Arabic name apart.
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
    expect(screen.getByLabelText('Name')).toBeTruthy();
    await userEvent.type(screen.getByLabelText('Name'), 'مصنع الشمال');
    expect(onChange).toHaveBeenCalled();
    const last = onChange.mock.calls.at(-1)![0] as { nameEn: string; nameAr: string };
    // The English column is still written for import, from the same one name.
    expect(last.nameEn).toBe(last.nameAr);
    expect(last.nameEn.length).toBeGreaterThan(0);
  });

  it('shows the name already stored, whichever column it was saved in', () => {
    render(<SingleNameInput label="Name" value={{ nameEn: 'North Factory', nameAr: '' }} onChange={() => {}} />);
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('North Factory');
  });
});
