import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { UsersDialogs } from './UsersTable';

vi.mock('../../../shared/auth/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', fullName: 'Admin', hasAvatar: false, roles: ['administrator'], sites: [], catalog: { roleDetails: [{ code: 'standard_user', nameEn: 'Standard user', nameAr: 'Standard user', adminGrantOnly: false }] } },
    can: () => true,
    activeSite: '',
    setActiveSite: vi.fn(),
    canSeeAllSites: true,
  }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en' },
  }),
}));

/** The create-user dialog over a controller whose form state lives in React state. */
function CreateUserHarness() {
  const [form, setForm] = useState({ fullName: '', email: '', password: '', departmentId: '' });
  const controller = {
    creating: true,
    setCreating: vi.fn(),
    form,
    setForm,
    roles: ['standard_user'],
    setRoles: vi.fn(),
    siteIds: [],
    setSiteIds: vi.fn(),
    errors: {},
    create: { isPending: false, mutate: vi.fn() },
  } as unknown as Parameters<typeof UsersDialogs>[0]['controller'];
  return (
    <UsersDialogs
      controller={controller}
      siteRows={[]}
      deptRows={[]}
      siteCode={() => ''}
      deptName={() => ''}
    />
  );
}

describe('UsersDialogs create-user form', () => {
  it('keeps the caret in the name field while the form re-renders on every keystroke', () => {
    render(<CreateUserHarness />);
    const name = screen.getByLabelText('common.name') as HTMLInputElement;
    name.focus();
    for (const letter of 'Mohamed') {
      fireEvent.change(name, { target: { value: name.value + letter } });
      expect(document.activeElement).toBe(name);
    }
    expect(name.value).toBe('Mohamed');
  });

  it('marks the create-user fields the way the backend validates them', () => {
    render(<CreateUserHarness />);
    expect(screen.getByLabelText('common.name')).toHaveAttribute('aria-required', 'true');
    expect(screen.getByLabelText('settings.email')).toHaveAttribute('aria-required', 'true');
    expect(screen.getByLabelText('settings.password')).toHaveAttribute('aria-required', 'true');
    expect(screen.getByLabelText('settings.department')).not.toHaveAttribute('aria-required');
    // The department select and the sites group are the two optional things on this form.
    expect(screen.getAllByText('common.optional')).toHaveLength(2);
  });
});
