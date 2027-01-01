import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import { DelegationDialogs } from './DelegationsPageParts';

/**
 * His section 32: "Delegation to whom among the people with him in the department: he types @ and it
 * appears to him in a box. The delegation is signature delegation; it needs no type. The name, and
 * from what time and date to what, and the other approves, done."
 */
const contacts = [
  { id: 'u1', full_name: 'Ahmed Samy' },
  { id: 'u2', full_name: 'Mona Ahmed' },
];

function renderDialog(onForm = vi.fn()) {
  return render(
    <DelegationDialogs
      asking={false} creating askNote="" form={{ delegatorId: '', delegateId: '', startsAt: '', endsAt: '' }}
      reasons={[]} valid={false} pendingAsk={false} pendingCreate={false} createFields={{}}
      canManageOthers={false} profileId="me" profileName="Me Myself"
      users={[]} contacts={contacts} t={i18n.t.bind(i18n) as never}
      onAskNote={() => {}} onForm={onForm} onCloseAsk={() => {}} onSendAsk={() => {}}
      onCloseCreate={() => {}} onCreate={() => {}} />,
  );
}

describe('naming the delegate', () => {
  it('names the person by typing @ and part of the name', async () => {
    const onForm = vi.fn();
    renderDialog(onForm);
    await userEvent.type(screen.getByRole('combobox', { name: /Delegate/ }), '@mona');
    await userEvent.click(screen.getByRole('option', { name: /Mona Ahmed/ }));
    expect(onForm).toHaveBeenCalledWith(expect.objectContaining({ delegateId: 'u2' }));
  });

  it('offers no document type, because a delegation is a signature delegation', () => {
    renderDialog();
    expect(screen.queryByLabelText(/type/i)).toBeNull();
  });
});
