import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { DocumentType, Profile } from '../../../shared/api/types';
import { DocumentFormContent } from './DocumentFormContent';

/**
 * His 17.7: when he uploads the paper he chooses whether it is custody or not. So the choice is on
 * the upload screen, for a paper that carries money, and it is off until he says otherwise: the
 * paper goes on the department budget unless he says it is custody on a person.
 */
const type = (amountRequired: boolean): DocumentType => ({
  id: 't1', code: 'CDV', nameEn: 'Cash voucher', nameAr: 'إذن صرف', enabled: true, creatorRoles: ['standard_user'],
  formSchema: { amountRequired, fields: [] }, minAttachments: 0,
} as unknown as DocumentType);

const profile = { id: 'u1', sites: [{ id: 's1', nameEn: 'Factory 1', nameAr: 'مصنع ١', isDefault: true }] } as unknown as Profile;

const renderForm = (over: { amountRequired: boolean; editing?: boolean; custody?: boolean }) => {
  const setCustody = vi.fn();
  render(
    <MemoryRouter>
      <DocumentFormContent
        editing={over.editing ?? false}
        typeCode="CDV"
        siteId="s1"
        onBehalf=""
        types={[type(over.amountRequired)]}
        type={type(over.amountRequired)}
        fields={[]}
        profile={profile}
        summary="Spare parts"
        amount="1500"
        currency="EGP"
        custody={over.custody ?? false}
        values={{}}
        errors={{}}
        draftRestored={false}
        savePending={false}
        canCreateOnBehalf={false}
        onTypeChange={vi.fn()}
        setSiteId={vi.fn()}
        setOnBehalf={vi.fn()}
        setSummary={vi.fn()}
        setAmount={vi.fn()}
        setCurrency={vi.fn()}
        setCustody={setCustody}
        setValues={vi.fn()}
        setErrors={vi.fn()}
        onSubmit={vi.fn()}
        onSubmitDocument={vi.fn()}
      />
    </MemoryRouter>,
  );
  return setCustody;
};

describe('the custody choice on the upload screen', () => {
  it('is offered for a paper that carries money, and is off until the uploader says otherwise', () => {
    renderForm({ amountRequired: true });
    const box = screen.getByRole('checkbox', { name: /custody/i });
    expect(box).not.toBeChecked();
  });

  it('explains which of the two pays for the paper', () => {
    renderForm({ amountRequired: true });
    expect(screen.getByText(/not a charge on the department budget/i)).toBeInTheDocument();
  });

  it('is not offered for a paper type with no amount, which has nothing to be custody of', () => {
    renderForm({ amountRequired: false });
    expect(screen.queryByRole('checkbox', { name: /custody/i })).toBeNull();
  });

  it('is not offered while an existing paper is being edited: the choice is made at upload', () => {
    renderForm({ amountRequired: true, editing: true });
    expect(screen.queryByRole('checkbox', { name: /custody/i })).toBeNull();
  });

  it('tells the form when the uploader ticks it', () => {
    const setCustody = renderForm({ amountRequired: true });
    screen.getByRole('checkbox', { name: /custody/i }).click();
    expect(setCustody).toHaveBeenCalledWith(true);
  });
});
