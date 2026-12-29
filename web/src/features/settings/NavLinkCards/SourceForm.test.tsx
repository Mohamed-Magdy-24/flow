import { render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SourceForm } from './SourceList';
import type { IntegrationDetail } from '../../../shared/api/types';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));

vi.mock('../destinations/DestinationGate', () => ({
  useDestinationStatus: () => undefined,
  DestinationGateBadge: () => null,
}));

vi.mock('../destinations/DestinationSelect', () => ({
  DestinationSelect: () => null,
}));

function Harness() {
  const [form, setForm] = useState<{[key: string]: string}>({
    name: '', serviceUrl: '', entitySet: '', keyField: '', filter: '', top: '', authMode: 'basic', authUsername: '', authDomain: '', secret: '', archiveTitleField: '', archiveDateField: '', archiveTypeField: '',
  });
  return (
    <SourceForm
      integration={{ mine: true } as IntegrationDetail}
      isAdmin
      form={form}
      setForm={setForm}
      pending={false}
      onAdd={() => undefined}
    />
  );
}

describe('Navision source form', () => {
  it('marks the five fields the server requires and puts the rest behind a closed advanced section', () => {
    const { container } = render(<Harness />);
    for (const label of ['link.sourceName', 'link.serviceUrl', 'link.entitySet', 'link.authUsername']) {
      expect(screen.getByLabelText(label)).toHaveAttribute('aria-required', 'true');
    }
    // The web service access key is the fifth required field; it is a password input.
    const secret = container.querySelector('input[type="password"]') as HTMLInputElement;
    expect(secret).toHaveAttribute('aria-required', 'true');

    const details = container.querySelector('details') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(details.textContent).toContain('common.advanced');
  });

  it('opens the advanced section when the source already carries a value there', () => {
    const Filled = () => {
      const [form, setForm] = useState<{[key: string]: string}>({ keyField: 'No', authMode: 'basic', name: '', serviceUrl: '', entitySet: '', filter: '', top: '', authUsername: '', authDomain: '', secret: '', archiveTitleField: '', archiveDateField: '', archiveTypeField: '' });
      return <SourceForm integration={{ mine: true } as IntegrationDetail} isAdmin form={form} setForm={setForm} pending={false} onAdd={() => undefined} />;
    };
    const { container } = render(<Filled />);
    expect((container.querySelector('details') as HTMLDetailsElement).open).toBe(true);
  });
});
