import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import '../../../i18n';
import { CyclesInspector } from './CyclesInspector';

/**
 * A refused board save points at a stage. The stage's own name carries the sentence, so a person on
 * an eighty-box canvas reads which stage the server meant instead of hunting for it.
 */
const node = { id: 'n1', kind: 'action', label: 'Send to store', ownerKind: 'role', ownerRole: 'store', config: {} };

const show = (refusal?: { [property: string]: string }) =>
  render(<MemoryRouter><CyclesInspector node={node} board={{ nodes: [node], edges: [] }} types={{}} people={[]} roles={['store']}
    i18n={{ language: 'en' }} active={{}} labelOf={(n: { label: string }) => n.label} roleName={(r: string) => r}
    nodeUpdate={vi.fn()} setBranchTarget={vi.fn()} resolverFor={() => 'fixed_role'} refusal={refusal} /></MemoryRouter>);

describe('a refused stage says why', () => {
  it('marks the name of the refused stage and shows its reason once', () => {
    show({ label: 'A name is needed.' });
    expect(screen.getByLabelText(/Name/).getAttribute('aria-invalid')).toBe('true');
    expect(screen.getAllByText('A name is needed.')).toHaveLength(1);
  });

  it('says nothing when nothing was refused', () => {
    show();
    expect(screen.getByLabelText(/Name/).getAttribute('aria-invalid')).toBe('false');
  });
});
