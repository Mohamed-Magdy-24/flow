import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import { FactoryScope } from './FactoryScope';

/**
 * The line above a list that answers "which location am I looking at". The running app printed
 * "Showing {{location}} · BNF" because the terminology rename moved the placeholder while the caller
 * still passed `factory`; a person read the braces instead of the name.
 */
let activeSite = 's1';
vi.mock('../shared/auth/AuthContext', () => ({
  useAuth: () => ({
    activeSite,
    profile: { sites: [{ id: 's1', code: 'BNF', nameEn: 'Banha', nameAr: 'بنها' }] },
  }),
}));

beforeEach(async () => { await i18n.changeLanguage('en'); });

describe('the location a list is showing', () => {
  it('names the location, and never prints a placeholder', () => {
    render(<FactoryScope />);
    const line = screen.getByText(/Showing/);
    expect(line.textContent).toContain('Banha');
    expect(line.textContent).not.toContain('{{');
  });

  it('says so in Arabic with the Arabic name', async () => {
    await i18n.changeLanguage('ar');
    render(<FactoryScope />);
    const line = screen.getByText(/تعرض/);
    expect(line.textContent).toContain('بنها');
    expect(line.textContent).not.toContain('{{');
  });

  it('says plainly when the list spans every location', () => {
    activeSite = 'all';
    render(<FactoryScope />);
    expect(screen.getByText(/every location/i).textContent).not.toContain('{{');
    activeSite = 's1';
  });
});
