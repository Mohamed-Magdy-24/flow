import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import { GuidePage } from './GuidePage';

/**
 * His section 6, both halves: the "start here" card and "start the explanation" used to leave for
 * the onboarding screen ("completely wrong" / "wrong"), and both must teach inside the Guide.
 */
vi.mock('../../shared/auth/AuthContext', () => ({
  useAuth: () => ({
    can: () => true,
    profile: { id: 'admin1', integrations: { usable: 0 }, catalog: { capabilities: [] } },
  }),
}));

const renderPage = () => render(<MemoryRouter><GuidePage /></MemoryRouter>);

beforeEach(async () => { await i18n.changeLanguage('ar'); localStorage.clear(); });

describe('the Guide teaches inside the Guide', () => {
  it('"start the explanation" opens the walk here, not the onboarding screen', () => {
    // His words: '"Start the explanation" returns to onboarding — wrong.'
    localStorage.setItem('flow.roleTutorial.pending.admin1',
      JSON.stringify({ roles: ['cfo'], capabilities: ['manageDocuments'], detectedAt: new Date().toISOString() }));
    renderPage();
    const start = screen.getByRole('button', { name: /ابدأ شرح الدور الجديد/ });
    expect(document.querySelector('a[href*="roleTutorial"]')).toBeNull();
    fireEvent.click(start);
    expect(screen.getByRole('region', { name: 'الشرح خطوة بخطوة' })).toBeTruthy();
    localStorage.clear();
  });

  it('starts the walk from the start-here card instead of leaving for onboarding', () => {
    renderPage();
    const card = screen.getByText(/ابدأ من هنا: يومك الأول/).closest('.guide__card') as HTMLElement;
    const button = card.querySelector('button') as HTMLButtonElement;
    expect(card.querySelector('a[href*="onboarding"]')).toBeNull();
    fireEvent.click(button);
    expect(screen.getByRole('region', { name: 'الشرح خطوة بخطوة' })).toBeTruthy();
    expect(screen.getByText(/خطوة 1 من/)).toBeTruthy();
  });
});
