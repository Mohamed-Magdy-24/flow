import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import { DelegationsTable } from './DelegationsPageParts';
import type { Delegation } from '../../shared/api/types';

/**
 * His section 32: "the name, and from what time and date to what, and the other approves, done". The
 * delegate answers on the screen; nobody else can, and a delegation that is still waiting says so.
 */
const now = Date.parse('2027-01-01T10:00:00Z');
const base: Delegation = {
  id: 'del-1', delegatorId: 'mgr', delegatorName: 'Dina Manager',
  delegateId: 'me', delegateName: 'Me Myself',
  startsAt: '2027-01-01T09:00:00Z', endsAt: '2027-01-02T09:00:00Z', docTypeIds: null,
  acceptedAt: null, declinedAt: null,
};

const renderTable = (items: Delegation[], onAnswer = vi.fn(), profileId = 'me') => render(
  <DelegationsTable items={items} now={now} profileId={profileId} canManageOthers={false}
    t={i18n.t.bind(i18n) as never} onRemove={() => {}} onAnswer={onAnswer} />,
);

describe('answering a delegation', () => {
  it('offers the delegate accept and decline while it waits, and says it is waiting', () => {
    const onAnswer = vi.fn();
    renderTable([base], onAnswer);
    expect(screen.getByText('Waiting for the other person')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
    expect(onAnswer).toHaveBeenCalledWith('del-1', true);
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
    expect(onAnswer).toHaveBeenCalledWith('del-1', false);
  });

  it('gives nobody else the answer buttons', () => {
    renderTable([base], vi.fn(), 'someone-else');
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Decline' })).toBeNull();
  });

  it('shows an accepted delegation as active, a declined one as declined, and offers no answer again', () => {
    const { rerender } = renderTable([{ ...base, acceptedAt: '2027-01-01T09:05:00Z' }]);
    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
    rerender(
      <DelegationsTable items={[{ ...base, declinedAt: '2027-01-01T09:05:00Z' }]} now={now} profileId="me"
        canManageOthers={false} t={i18n.t.bind(i18n) as never} onRemove={() => {}} onAnswer={() => {}} />,
    );
    expect(screen.getByText('Declined')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
  });
});
