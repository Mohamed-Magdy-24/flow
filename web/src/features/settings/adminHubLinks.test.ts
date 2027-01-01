import { describe, expect, it } from 'vitest';
import { ADMIN_LINKS, visibleAdminLinks } from './adminHubLinks';

/**
 * The paper comes first (his line 322): the software is paper-based, so Settings opens with the
 * screens that make a paper, and the Guide - which explains them - stands last instead of being
 * where a screen is found.
 *
 * The second half is the rule that matters more: a person sees a row only when he holds a
 * capability that opens the screen behind it, and the same capabilities the route guard checks.
 */
const everyone = () => true;
const holds = (...capabilities: string[]) => (action: string) => capabilities.includes(action);
const routes = (can: (action: string) => boolean) => visibleAdminLinks(can).map((l) => l.to);

describe('Settings leads with the paper work', () => {
  it('opens on the document types and ends on the Guide', () => {
    expect(routes(everyone)[0]).toBe('/settings/document-types');
    expect(routes(everyone)[routes(everyone).length - 1]).toBe('/settings/guide');
    expect(routes(everyone)).toHaveLength(ADMIN_LINKS.length);
  });

  it('puts the paper type ahead of its cycle, and the cycle ahead of the roles', () => {
    const order = routes(everyone);
    expect(order.indexOf('/settings/document-types')).toBeLessThan(order.indexOf('/settings/cycles'));
    expect(order.indexOf('/settings/cycles')).toBeLessThan(order.indexOf('/settings/automation'));
    expect(order.indexOf('/settings/automation')).toBeLessThan(order.indexOf('/settings/roles'));
    expect(order.indexOf('/settings/roles')).toBeLessThan(order.indexOf('/settings/users'));
  });

  it('never lists the same screen twice', () => {
    const all = routes(everyone);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('a narrow role sees only what it may open', () => {
  it('gives an access administrator his three rows and no paper screen', () => {
    expect(routes(holds('manageAccess'))).toEqual([
      '/settings/access',
      '/settings/paper-permissions',
      '/settings/access-requests',
      '/settings/pending-changes',
      '/settings/guide',
    ]);
  });

  it('gives a person who may only create papers no administration at all', () => {
    expect(routes(holds('documents.create'))).toEqual(['/settings/csv-import', '/settings/guide']);
    expect(routes(holds('documents.create'))).not.toContain('/settings/document-types');
  });

  it('gives the paper administrator the paper rows and nothing about people or money', () => {
    const admin = routes(holds('manageDocuments'));
    expect(admin).toContain('/settings/document-types');
    expect(admin).toContain('/settings/cycles');
    expect(admin).not.toContain('/settings/users');
    expect(admin).not.toContain('/settings/e-invoicing');
    expect(admin).not.toContain('/settings/configuration');
  });
});
