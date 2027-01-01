import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { useTranslation } from 'react-i18next';
import { EditAccessRequestDialog } from './AccessRequestDialogs';

/**
 * A refused approval says which part of the grant the server refused. The note carries its own
 * sentence; a refused group (roles, types, sites, capabilities) is named above the note, because a
 * checkbox group has no field to mark.
 */
const item = { id: 'r1', status: 'pending', requester: { id: 'u1', fullName: 'Sara', roleCodes: [] }, roleCodes: [], typeCodes: [], siteIds: [], capabilityKeys: [], reason: 'need it' } as never;

function Harness({ refusal }: { refusal?: { [field: string]: string } }) {
  const { t } = useTranslation();
  return <EditAccessRequestDialog item={item} canRoles pending={false} saveDisabled={false}
    roleItems={[{ key: 'store', label: 'Store' }]} typeItems={[]} siteItems={[]} capabilityItems={[]}
    roleCodes={[]} typeCodes={[]} siteIds={[]} capabilityKeys={[]} note="" t={t}
    onRoleCodes={vi.fn()} onTypeCodes={vi.fn()} onSiteIds={vi.fn()} onCapabilityKeys={vi.fn()} onNote={vi.fn()}
    onClose={vi.fn()} onSave={vi.fn()} refusal={refusal} />;
}

describe('a refused access grant says what was refused', () => {
  it('marks the note and names a refused group', () => {
    render(<Harness refusal={{ note: 'This note is too long.', roleCodes: 'That role cannot be granted here.' }} />);
    expect(screen.getByLabelText(/Note/).getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(/Approval roles: That role cannot be granted here\./)).toBeTruthy();
  });

  it('says nothing when nothing was refused', () => {
    render(<Harness />);
    expect(screen.getByLabelText(/Note/).getAttribute('aria-invalid')).toBe('false');
  });
});
