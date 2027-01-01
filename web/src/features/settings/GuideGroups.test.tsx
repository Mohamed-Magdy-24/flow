import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import '../../i18n';
import { GUIDE_SETUP_ORDER, GUIDE_ENTRIES, splitGuideEntries, visibleGuideEntries } from '../onboarding/guide-catalog';
import { GuideGroups } from './GuideGroups';

/**
 * The Guide used to be one A-to-Z list, so the first thing an administrator read was "Account
 * settings" and the screen he actually starts with sat in the middle. The paper comes first now, in
 * the order an installation is set up, and the rest keeps A to Z below it.
 */
const titles = (entries: readonly { id: string }[]) => entries.map((e) => e.id);
const everyone = () => true;

describe('the Guide leads with the administrator\'s own order', () => {
  it('puts the paper type first, then its cycle, then the roles that decide who may touch it', () => {
    const { setup } = splitGuideEntries(visibleGuideEntries({ can: everyone }));
    expect(titles(setup)).toEqual([...GUIDE_SETUP_ORDER]);
    expect(titles(setup)[0]).toBe('documentTypes');
    expect(titles(setup).indexOf('cycles')).toBeLessThan(titles(setup).indexOf('roles'));
    expect(titles(setup).indexOf('roles')).toBeLessThan(titles(setup).indexOf('users'));
  });

  it('keeps every other feature, none of them twice', () => {
    const visible = visibleGuideEntries({ can: everyone });
    const { setup, rest } = splitGuideEntries(visible);
    expect(setup.length + rest.length).toBe(visible.length);
    for (const entry of setup) expect(rest.map((e) => e.id)).not.toContain(entry.id);
  });

  it('never shows a setup step the person may not open', () => {
    const narrow = visibleGuideEntries({ can: (action: string) => action === 'manageAccess' });
    const { setup } = splitGuideEntries(narrow);
    expect(titles(setup)).toEqual(['access', 'paperPermissions']);
    expect(titles(setup)).not.toContain('documentTypes');
  });

  it('every setup step points at a screen the catalogue already had', () => {
    for (const id of GUIDE_SETUP_ORDER) expect(GUIDE_ENTRIES.map((e) => e.id)).toContain(id);
  });
});

describe('the grouped page renders the two parts in order', () => {
  const card = (id: string, title: string) => ({ id, title, body: `${title} body`, action: `Open ${title}`, route: `/${id}` });

  it('draws the setup heading first and the A-to-Z heading after it', () => {
    render(<MemoryRouter><GuideGroups setup={[card('documentTypes', 'Document types')]} rest={[card('account', 'Account settings')]} /></MemoryRouter>);
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings[0]).toBe('Start here, in this order');
    expect(headings[1]).toBe('Document types');
    expect(headings).toContain('Everything else, A to Z');
    expect(screen.getByText('Document types body')).toBeTruthy();
  });

  it('shows no setup heading when the person may not configure anything', () => {
    render(<MemoryRouter><GuideGroups setup={[]} rest={[card('account', 'Account settings')]} /></MemoryRouter>);
    expect(screen.queryByText('Start here, in this order')).toBeNull();
    expect(screen.getByText('Everything else, A to Z')).toBeTruthy();
  });
});
