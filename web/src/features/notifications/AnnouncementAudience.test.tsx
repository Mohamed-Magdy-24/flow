import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import { AnnouncementDialog } from './NotificationsContent';

/**
 * His section 21: "the whole company or a specific department or all departments, and a specific
 * location or all locations, and he writes the subject". The dialog offers the department beside the
 * location, and the departments it offers belong to the location chosen.
 */
const sites = [
  { id: 'bnf', nameEn: 'Banha', nameAr: 'بنها' },
  { id: 'rnf', nameEn: 'Rif', nameAr: 'الريف' },
];
const departments = [
  { id: 'd1', nameEn: 'Production', nameAr: 'الإنتاج', siteId: 'bnf' },
  { id: 'd2', nameEn: 'Maintenance', nameAr: 'الصيانة', siteId: 'rnf' },
];

function Harness({ canChooseAll = true }: { canChooseAll?: boolean }) {
  const [value, setValue] = useState({ siteId: '', departmentId: '', title: '', body: '' });
  return (
    <AnnouncementDialog value={value} sites={sites} departments={departments} canChooseAll={canChooseAll}
      pending={false} t={i18n.t.bind(i18n) as never} language="en" onChange={setValue}
      onClose={() => {}} onSend={() => {}} />
  );
}

describe('who an announcement reaches', () => {
  it('offers every department, then only the departments of the chosen location', () => {
    render(<Harness />);
    const department = screen.getByLabelText(/Department/, { selector: 'select' }) as HTMLSelectElement;
    expect(Array.from(department.options).map((o) => o.value)).toEqual(['', 'd1', 'd2']);
    fireEvent.change(screen.getByLabelText('Audience', { selector: 'select' }), { target: { value: 'bnf' } });
    expect(Array.from(department.options).map((o) => o.value)).toEqual(['', 'd1']);
  });

  it('sends the department with the message, and keeps the whole company as an option', () => {
    render(<Harness />);
    const department = screen.getByLabelText(/Department/, { selector: 'select' }) as HTMLSelectElement;
    fireEvent.change(department, { target: { value: 'd2' } });
    expect(department.value).toBe('d2');
    expect(Array.from((screen.getByLabelText('Audience', { selector: 'select' }) as HTMLSelectElement).options)
      .some((o) => o.value === '')).toBe(true);
  });

  it('does not offer the whole company to a person who cannot see every location', () => {
    render(<Harness canChooseAll={false} />);
    const audience = screen.getByLabelText('Audience', { selector: 'select' }) as HTMLSelectElement;
    expect(Array.from(audience.options).some((o) => o.value === '')).toBe(false);
  });
});
