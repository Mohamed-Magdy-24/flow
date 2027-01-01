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

/**
 * His words: "give this stage to a specific person" is useless, everything is determined from the
 * canvas. A stage in the type editor is held by a role; naming one person belongs to the cycle canvas.
 * A stage already named for one person keeps that person - the editor shows whose it is and sends the
 * same value back, so a save that touched something else never moves a paper to another holder.
 */
describe('a stage here is held by a role, and a named holder is kept', () => {
  const people = [{ id: 'u1', fullName: 'Dina Department Manager' }];
  const personStage = {
    roleCode: null, assigneeUserId: 'u1', resolver: 'fixed_role',
    actionKind: 'approve', returnTo: 'creator', requiresSignature: true,
  };

  const showWith = (steps: object[], setStep = vi.fn(), setSteps = vi.fn()) => {
    render(<DocTypeStepsCard creating roles={['dept_manager', 'cfo']} people={people} roleName={(r: string) => r}
      existing={null} state={{ steps, terminalState: 'APPROVED' }}
      set={vi.fn()} setSteps={setSteps} setStep={setStep} />);
    return { setStep, setSteps };
  };

  it('offers roles only, never a named person', () => {
    showWith([stage(true)]);
    const holder = screen.getByLabelText(/Stage holder/) as HTMLSelectElement;
    expect([...holder.options].map((o) => o.value)).toEqual(['dept_manager', 'cfo']);
    expect(screen.queryByText('A named person')).toBeNull();
  });

  it('shows a person-held stage as that person and leaves the stored holder alone', () => {
    const { setStep } = showWith([personStage]);
    expect(screen.getByText(/Held by Dina Department Manager/)).toBeTruthy();
    expect(screen.queryByLabelText(/Stage holder/)).toBeNull();
    expect(setStep).not.toHaveBeenCalled();
  });

  it('keeps the person when another stage on the same type is edited', () => {
    const { setStep } = showWith([personStage, stage(true)]);
    fireEvent.change(screen.getByLabelText(/Stage holder/), { target: { value: 'cfo' } });
    expect(setStep).toHaveBeenCalledTimes(1);
    expect(setStep).toHaveBeenCalledWith(1, { roleCode: 'cfo', resolver: 'fixed_role' });
  });
});
