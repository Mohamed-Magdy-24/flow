import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import '../../../i18n';
import { CyclesPaperFields } from './CyclesPaperFields';
import { CyclesInspector } from './CyclesInspector';

/**
 * The start card names the paper it raises, from the list of types he made. Never free text: a name
 * typed in that matches nothing is exactly what he refused.
 */
const node = { id: 'n1', kind: 'trigger', label: 'canvas.triggerLabel', config: {} };
const types = {
  data: { items: [
    { code: 'CDV', nameEn: 'Cash Disbursement Voucher', nameAr: 'إذن صرف', enabled: true, creatorRoles: ['standard_user'], fields: [{}, {}] },
    { code: 'OLD', nameEn: 'Retired', nameAr: 'متوقف', enabled: false, creatorRoles: [], fields: [] },
  ] },
};

const show = (overrides: { [key: string]: unknown } = {}) =>
  render(<MemoryRouter><CyclesPaperFields node={{ ...node, ...overrides }} types={types} i18n={{ language: 'en' }} nodeUpdate={vi.fn()} /></MemoryRouter>);

describe('the start card picks its paper from a list', () => {
  it('lists the types that exist and leaves the switched-off ones out', () => {
    show();
    expect(screen.getByRole('option', { name: /Cash Disbursement Voucher/ })).toBeTruthy();
    expect(screen.queryByRole('option', { name: /Retired/ })).toBeNull();
    // It is a choice, not a text box: no typing a name that means nothing.
    expect(screen.getByRole('combobox')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('says what the chosen paper carries', () => {
    show({ config: { documentTypeCode: 'CDV' } });
    expect(screen.getByText(/Its roles: standard_user. Its form: 2 fields./)).toBeTruthy();
  });

  it('names the card after the paper it raises', () => {
    const nodeUpdate = vi.fn();
    render(<MemoryRouter><CyclesPaperFields node={node} types={types} i18n={{ language: 'en' }} nodeUpdate={nodeUpdate} /></MemoryRouter>);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'CDV' } });
    expect(nodeUpdate).toHaveBeenCalledWith('n1', expect.objectContaining({ label: 'Cash Disbursement Voucher' }));
  });

  it('says a converted call-paper card uses only one side', () => {
    render(<MemoryRouter><CyclesInspector node={{ ...node, kind: 'paper', config: { documentTypeCode: 'CDV', unusedSide: 'false' } }}
      board={{ nodes: [], edges: [] }} types={types} people={[]} roles={[]} i18n={{ language: 'en' }}
      active={{}} labelOf={() => 'Paper'} roleName={(r: string) => r} nodeUpdate={vi.fn()} setBranchTarget={vi.fn()} resolverFor={() => 'fixed_role'} /></MemoryRouter>);
    expect(screen.getByText(/only the approved side is used/)).toBeTruthy();
    // And it still names its paper, from the same list.
    expect(screen.getByRole('option', { name: /Cash Disbursement Voucher/ })).toBeTruthy();
  });

  it('offers to make a type when there is nothing to raise', () => {
    render(<MemoryRouter><CyclesPaperFields node={node} types={{ data: { items: [] } }} i18n={{ language: 'en' }} nodeUpdate={vi.fn()} /></MemoryRouter>);
    expect(screen.getByText(/You have not made a paper type yet/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Make one' })).toBeTruthy();
  });
});
