import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { PersonMentionPicker } from './PersonMentionPicker';

const people = [
  { id: 'u1', fullName: 'Ahmed Samy' },
  { id: 'u2', fullName: 'Mona Ahmed' },
  { id: 'u3', fullName: 'سارة محمود' },
];

describe('PersonMentionPicker', () => {
  it('finds a person by typing @ and part of the name, and names them on pick', async () => {
    const onSelect = vi.fn();
    render(<PersonMentionPicker label="Named person" people={people} value={null} onSelect={onSelect} />);
    await userEvent.type(screen.getByRole('combobox', { name: 'Named person' }), '@mona');
    await userEvent.click(screen.getByRole('option', { name: /Mona Ahmed/ }));
    expect(onSelect).toHaveBeenCalledWith({ id: 'u2', fullName: 'Mona Ahmed' });
  });

  it('picks with the keyboard and shows the chosen person as a mention', async () => {
    const onSelect = vi.fn();
    const { rerender } = render(<PersonMentionPicker label="Named person" people={people} value={null} onSelect={onSelect} />);
    const input = screen.getByRole('combobox', { name: 'Named person' });
    await userEvent.type(input, '@ahmed');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(onSelect).toHaveBeenCalledWith({ id: 'u2', fullName: 'Mona Ahmed' });
    rerender(<PersonMentionPicker label="Named person" people={people} value="u2" valueName="Mona Ahmed" onSelect={onSelect} />);
    expect(screen.getByRole('combobox', { name: 'Named person' })).toHaveValue('@Mona Ahmed');
  });

  it('says so when nobody matches, and clears a named person', async () => {
    const onSelect = vi.fn();
    render(<PersonMentionPicker label="Named person" people={people} value="u1" valueName="Ahmed Samy" onSelect={onSelect} />);
    await userEvent.click(screen.getByRole('button', { name: 'Remove Ahmed Samy' }));
    expect(onSelect).toHaveBeenCalledWith(null);
    await userEvent.type(screen.getByRole('combobox', { name: 'Named person' }), '@zzzz');
    expect(screen.getByText('Nobody in the directory matches that name.')).toBeInTheDocument();
  });
});
