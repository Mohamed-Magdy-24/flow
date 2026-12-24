import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { TypeMentionPicker } from './TypeMentionPicker';

const types = [
  { code: 'CDV', name: 'Cash disbursement voucher' },
  { code: 'PCV', name: 'Petty cash voucher' },
  { code: 'PR', name: 'Purchase requisition' },
];

describe('TypeMentionPicker', () => {
  it('finds a paper type by typing @ and part of its name, and names it on pick', async () => {
    const onSelect = vi.fn();
    render(<TypeMentionPicker label="Paper type it invokes" types={types} value={null} onSelect={onSelect} />);
    await userEvent.type(screen.getByRole('combobox', { name: 'Paper type it invokes' }), '@cash dis');
    await userEvent.click(screen.getByRole('option', { name: /Cash disbursement voucher/ }));
    expect(onSelect).toHaveBeenCalledWith({ code: 'CDV', name: 'Cash disbursement voucher' });
  });

  it('finds a paper type by its code and shows the chosen type as a mention', async () => {
    const onSelect = vi.fn();
    const { rerender } = render(<TypeMentionPicker label="Paper type it invokes" types={types} value={null} onSelect={onSelect} />);
    await userEvent.type(screen.getByRole('combobox', { name: 'Paper type it invokes' }), '@CDV');
    await userEvent.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith({ code: 'CDV', name: 'Cash disbursement voucher' });
    rerender(<TypeMentionPicker label="Paper type it invokes" types={types} value="CDV" onSelect={onSelect} />);
    expect(screen.getByRole('combobox', { name: 'Paper type it invokes' })).toHaveValue('@Cash disbursement voucher');
  });

  it('says so when no type matches, and clears a named type', async () => {
    const onSelect = vi.fn();
    render(<TypeMentionPicker label="Paper type it invokes" types={types} value="PR" onSelect={onSelect} />);
    await userEvent.click(screen.getByRole('button', { name: 'Remove Purchase requisition' }));
    expect(onSelect).toHaveBeenCalledWith(null);
    await userEvent.type(screen.getByRole('combobox', { name: 'Paper type it invokes' }), '@zzzz');
    expect(screen.getByText('No paper type matches that name.')).toBeInTheDocument();
  });
});
