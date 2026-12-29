import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Input, ToastProvider } from '../../design-system/components';
import { missingRequiredFields, namesOf } from './requiredFields';
import { useRequiredFieldReport } from './useRequiredFieldReport';

function Form({ onSave }: { onSave: () => void }) {
  useRequiredFieldReport();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  return (
    <form onSubmit={(event) => { event.preventDefault(); onSave(); }}>
      <Input label="Payee" required value={name} onChange={(event) => setName(event.target.value)} />
      <Input label="Amount" required value={amount} onChange={(event) => setAmount(event.target.value)} />
      <Input label="Note" optional value="" onChange={() => undefined} />
      <button type="submit">Save</button>
    </form>
  );
}

/** The report is read from the toast provider, so the form sits inside it. */
function Harness({ onSave }: { onSave: () => void }) {
  return <ToastProvider><Form onSave={onSave} /></ToastProvider>;
}

describe('required field report', () => {
  it('names every empty required field in order and leaves the optional ones out', () => {
    const form = document.createElement('form');
    form.innerHTML = `
      <label for="a">Payee</label><input id="a" aria-required="true" />
      <label for="b">Amount</label><input id="b" aria-required="true" value="12" />
      <label for="c">Note</label><input id="c" />
    `;
    const missing = missingRequiredFields(form);
    expect(missing.map((field) => field.label)).toEqual(['Payee']);
    expect(namesOf(missing)).toEqual(['Payee']);
  });

  it('takes the required mark out of the name it reads', () => {
    const form = document.createElement('form');
    form.innerHTML = `
      <label for="a"><span class="field__required" aria-hidden="true">*</span>Payee</label>
      <input id="a" aria-required="true" />
    `;
    expect(missingRequiredFields(form)[0]?.label).toBe('Payee');
  });

  it('stops the save, says what is missing and puts the cursor in the first field', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<Harness onSave={onSave} />);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText(/Fill in Payee and Amount/)).toBeInTheDocument();
    expect(screen.getByLabelText('Payee')).toHaveFocus();
  });

  it('saves once the required fields hold something', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<Harness onSave={onSave} />);
    await user.type(screen.getByLabelText('Payee'), 'Hana');
    await user.type(screen.getByLabelText('Amount'), '125');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
