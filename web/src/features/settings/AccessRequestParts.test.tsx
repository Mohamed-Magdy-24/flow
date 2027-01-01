import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { AccessRequestDialog } from './AccessRequestParts';

/**
 * A refused access request says which part of the ask the server refused: the reason carries its
 * own sentence, and a refused group is named, so the requester fixes the ask instead of guessing.
 */
const opt = {
  roles: ['store'], types: [], sites: [], capabilities: [],
} as never;

const show = (refusal?: { [field: string]: string }) =>
  render(<AccessRequestDialog open opt={opt} ar={false} profileTypeCodes={[]} profileSiteIds={[]}
    reason="Need it for the store" setReason={vi.fn()} roleCodes={['store']} setRoleCodes={vi.fn()}
    typeCodes={[]} setTypeCodes={vi.fn()} siteIds={[]} setSiteIds={vi.fn()} capabilityKeys={[]} setCapabilityKeys={vi.fn()}
    chosen={1} createNeedsType={false} pending={false} confirming={false} onClose={vi.fn()} onSubmit={vi.fn()}
    onConfirm={vi.fn()} onBack={vi.fn()} refusal={refusal} />);

describe('a refused access request says what was refused', () => {
  it('marks the reason and names a refused group', () => {
    show({ reason: 'Say a little more.', roleCodes: 'That role is not granted from here.' });
    expect(screen.getByLabelText(/Why do you need it|Reason/i).getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(/Approval roles: That role is not granted from here\./)).toBeTruthy();
  });

  it('says nothing when nothing was refused', () => {
    show();
    const reason = screen.getByLabelText(/Why do you need it|Reason/i);
    expect(reason.getAttribute('aria-invalid')).toBe('false');
  });
});
