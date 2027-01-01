import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '../../../i18n';
import { DocTypeStepsCard } from './DocTypeStepsCard';

/**
 * His line 337: he must know whether a stage is a signing stage or a review stage. The type editor
 * used to say "Signature needed" in a tick box, which reads like an optional extra rather than the
 * kind of stage it is. Each stage now says which it is, and the stored flag behind it is the same
 * one the runtime already reads, so nothing about a paper in flight changes.
 */
const stage = (requiresSignature: boolean) => ({
  roleCode: 'dept_manager', assigneeUserId: null, resolver: 'fixed_role',
  actionKind: 'approve', returnTo: 'creator', requiresSignature,
});

const show = (requiresSignature: boolean, setStep = vi.fn()) => {
  render(<DocTypeStepsCard creating roles={['dept_manager']} people={[]} roleName={(r: string) => r}
    existing={null} state={{ steps: [stage(requiresSignature)], terminalState: 'APPROVED' }}
    set={vi.fn()} setSteps={vi.fn()} setStep={setStep} />);
  return setStep;
};

describe('a stage says whether it signs or reviews', () => {
  it('offers the two and no tick box', () => {
    show(true);
    const select = screen.getByLabelText(/This stage/) as HTMLSelectElement;
    expect([...select.options].map((o) => o.value)).toEqual(['signs', 'reviews']);
    expect(screen.queryByText('Signature needed')).toBeNull();
    expect(select.value).toBe('signs');
  });

  it('shows a review stage as a review, not as a missing signature', () => {
    show(false);
    expect((screen.getByLabelText(/This stage/) as HTMLSelectElement).value).toBe('reviews');
  });

  it('writes the same stored flag the runtime already reads', () => {
    const setStep = show(true);
    fireEvent.change(screen.getByLabelText(/This stage/), { target: { value: 'reviews' } });
    expect(setStep).toHaveBeenCalledWith(0, { requiresSignature: false });
    fireEvent.change(screen.getByLabelText(/This stage/), { target: { value: 'signs' } });
    expect(setStep).toHaveBeenLastCalledWith(0, { requiresSignature: true });
  });
});
