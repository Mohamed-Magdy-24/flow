import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { IntegrationOverview } from './IntegrationOverview';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => ({
      'errors.field.duplicate': 'Another record already uses this value.',
      'common.code': 'Code',
      'common.name': 'Name',
    })[key] ?? key,
    i18n: { language: 'en' },
  }),
}));

const props = {
  mine: [], shared: [], others: [],
  name: (c: { nameEn: string; nameAr: string }) => c.nameEn,
  ar: false, canConnect: true, isAdmin: false, profile: null,
  form: { code: '', nameEn: '', nameAr: '', siteId: '' },
  setForm: () => {},
  create: {},
  createFields: {} as {[key: string]: string},
  sites: [], selectedId: null, setSelectedId: () => {},
};

describe('a refused connection names the field it refused', () => {
  it('shows the reason under the code, not only in a banner', () => {
    render(<IntegrationOverview {...props} createFields={{ code: 'Another record already uses this value.' }} />);
    const code = screen.getByLabelText(/Code/);
    expect(code).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Another record already uses this value.')).toBeTruthy();
  });

  it('shows nothing under a field the server did not refuse', () => {
    render(<IntegrationOverview {...props} createFields={{}} />);
    expect(screen.getByLabelText(/Code/)).toHaveAttribute('aria-invalid', 'false');
  });
});
