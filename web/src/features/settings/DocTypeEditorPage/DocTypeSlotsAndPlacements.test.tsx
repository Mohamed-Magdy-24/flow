import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '../../../i18n';
import { DocTypeSlotsAndPlacements } from './DocTypeSlotsAndPlacements';

/**
 * A signature belongs to a role (his line 304). The stage's holder may still be a role or a named
 * person (line 337), but that is who acts, not whose mark the paper carries: the sheet prints the
 * name of whoever signed at the role. So the editor must not offer a named person as a new
 * placement subject, and a placement already stored that way must stay visible rather than be
 * rewritten behind the admin's back.
 */
const roles = ['dept_manager', 'cfo'];
const people = [{ id: 'u1', fullName: 'Dina Department Manager' }];
const rolePlacement = { subjectKind: 'role', roleCode: 'cfo', userId: null, anchor: 'footer' };
const personPlacement = { subjectKind: 'person', roleCode: null, userId: 'u1', anchor: 'note' };

const show = (signaturePlacements: object[], set = vi.fn()) => {
  render(<DocTypeSlotsAndPlacements set={set} roles={roles} people={people} roleName={(r: string) => r}
    state={{ attachmentSlots: [], signaturePlacements, fields: [{ key: 'note', labelEn: 'Note', labelAr: 'ملاحظة' }] }} />);
  return set;
};

const subjects = () => screen.getAllByLabelText(/Signature of/) as HTMLSelectElement[];

describe('a signature placement is the role\'s', () => {
  it('offers only roles, never a named person', () => {
    show([rolePlacement]);
    const choices = [...subjects()[0]!.options].map((o) => o.value);
    expect(choices).toEqual(roles);
    expect(screen.queryByText('A named person')).toBeNull();
  });

  it('keeps a placement stored for one named person, showing whose it is and changing nothing', () => {
    const set = show([personPlacement]);
    expect(subjects()[0]!.value).toBe('__kept_person__');
    expect(screen.getByText(/Dina Department Manager · named person \(kept\)/)).toBeTruthy();
    expect(set).not.toHaveBeenCalled();
  });

  it('moves a kept person placement onto a role when the admin chooses one', () => {
    const set = show([personPlacement]);
    fireEvent.change(subjects()[0]!, { target: { value: 'cfo' } });
    expect(set).toHaveBeenCalledWith({
      signaturePlacements: [{ subjectKind: 'role', roleCode: 'cfo', userId: null, anchor: 'note' }],
    });
  });
});
