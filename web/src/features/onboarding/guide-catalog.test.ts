import { describe, expect, it } from 'vitest';
import { GUIDE_ENTRIES, visibleGuideEntries, visibleOnboardingSteps } from './guide-catalog';
import { enResources, arResources } from '../../i18n/resources';

const nobody = { can: () => false };
const admin = { can: () => true };
const only = (...actions: string[]) => ({ can: (a: string) => actions.includes(a) });

const at = (dict: {[key: string]: unknown}, dotted: string): unknown =>
  dotted.split('.').reduce<unknown>((node, part) => (node && typeof node === 'object' ? (node as {[key: string]: unknown})[part] : undefined), dict);

describe('guide catalogue', () => {
  it('shows everyone the everyday features and no administration', () => {
    const ids = visibleGuideEntries(nobody).map((e) => e.id);
    expect(ids).toContain('home');
    expect(ids).toContain('signatures');
    // His words: "there is an option for the Guide page inside the Guide page itself, and that is wrong".
    expect(ids).not.toContain('guide');
    expect(ids).toContain('startHere');
    expect(ids).toContain('dependentPapers');
    expect(ids).toContain('resilience');
    expect(ids).toContain('accountSecurity');
    expect(ids).not.toContain('canvas');
    expect(ids).not.toContain('pdfForm');
    expect(ids).not.toContain('subflowNode');
    expect(ids).not.toContain('scanForm');
    expect(ids).toContain('liveGraph');
    expect(ids).not.toContain('productionOps');
    expect(ids).not.toContain('securityReference');
    expect(ids).not.toContain('locations');
    expect(ids).not.toContain('users');
    expect(ids).not.toContain('approvals');
  });

  it('shows an administrator every entry', () => {
    expect(visibleGuideEntries(admin)).toHaveLength(GUIDE_ENTRIES.length);
  });

  it('the start-here card teaches inside the Guide instead of leaving for the onboarding screen', () => {
    // His words: '"Start here: your first day from start to finish" on the Guide screen goes to the
    // onboarding screen, and that is completely wrong.'
    const start = GUIDE_ENTRIES.find((e) => e.id === 'startHere');
    expect(start?.route).toBe('/settings/guide');
    expect(start?.walk).toBe('setup');
    expect(GUIDE_ENTRIES.filter((e) => e.walk).map((e) => e.id)).toEqual(['startHere']);
  });

  it('filters by capability, not role name', () => {
    const ids = visibleGuideEntries(only('documents.approve', 'archive')).map((e) => e.id);
    expect(ids).toContain('approvals');
    expect(ids).toContain('allDocuments');
    expect(ids).toContain('archive');
    expect(ids).not.toContain('tracking');
  });

  it('shows integrations to a person with a usable connection', () => {
    const ids = visibleGuideEntries({ can: () => false, integrationsUsable: 1 }).map((e) => e.id);
    expect(ids).toContain('integrations');
    expect(ids).toContain('navisionLink');
  });

  it('every entry has title, body and action in both languages, and an exact route', () => {
    for (const e of GUIDE_ENTRIES) {
      expect(e.route.startsWith('/')).toBe(true);
      for (const dict of [enResources, arResources]) {
        for (const part of ['title', 'body', 'action']) {
          expect(typeof at(dict, `guide.entry.${e.id}.${part}`), `${e.id}.${part}`).toBe('string');
        }
      }
    }
  });

  it('routes are unique per entry except shared screens', () => {
    const byRoute = new Map<string, string[]>();
    for (const e of GUIDE_ENTRIES) byRoute.set(e.route, [...(byRoute.get(e.route) ?? []), e.id]);
    // Shared screens: several entries explain different features of one screen.
    expect(byRoute.get('/settings/locations')).toEqual(['departments', 'locations']);
    expect(byRoute.get('/documents')).toEqual(['dependentPapers', 'liveGraph', 'myDocuments']);
    // His 25.1: Paper Tools opens the list of every paper the person may see, not an empty My Documents.
    expect(byRoute.get('/documents/all')).toEqual(['allDocuments', 'paperTools']);
    expect(byRoute.get('/settings/account')).toEqual(['account', 'accountSecurity']);
    expect(byRoute.get('/settings/cycles')).toEqual(['canvas', 'cycles', 'subflowNode']);
    expect(byRoute.get('/settings/document-types')).toEqual(['documentTypes', 'pdfForm']);
    expect(byRoute.get('/settings/integrations')).toEqual(['integrations', 'navisionLink']);
    expect(byRoute.get('/documents/new')).toEqual(['newDocument', 'resilience']);
    expect(byRoute.get('/settings/audit')).toEqual(['audit', 'productionOps', 'securityReference']);
    expect(byRoute.get('/settings/guide')).toEqual(['startHere']);
    // His section 39: the Reports and tools screen is deleted, so no Guide card points there.
    const deletedRoute = ['', 'reports'].join('/');
    expect(byRoute.has(deletedRoute)).toBe(false);
  });
});

describe('onboarding steps', () => {
  it('a standard user gets welcome, signatures, a first paper and the guide — no setup they cannot do', () => {
    expect(visibleOnboardingSteps(nobody).map((s) => s.id)).toEqual([
      'welcome', 'cycle', 'privacy', 'signatures', 'firstPaper', 'ready',
    ]);
  });

  it('an administrator gets the full setup in build order', () => {
    expect(visibleOnboardingSteps(admin).map((s) => s.id)).toEqual([
      'welcome', 'cycle', 'privacy', 'location', 'usersRoles', 'departments',
      'documentTypesCycles', 'canvasTest', 'signatures', 'integrations', 'firstPaper', 'ready',
    ]);
  });

  it('setup steps deep-link to the exact configuring screen', () => {
    const routes = Object.fromEntries(visibleOnboardingSteps(admin).map((s) => [s.id, s.route]));
    expect(routes.location).toBe('/settings/locations');
    expect(routes.usersRoles).toBe('/settings/users');
    expect(routes.departments).toBe('/settings/locations');
    expect(routes.documentTypesCycles).toBe('/settings/document-types');
    expect(routes.canvasTest).toBe('/settings/cycles');
    expect(routes.firstPaper).toBe('/documents/new');
    expect(routes.signatures).toBe('/settings/signatures');
    expect(routes.integrations).toBe('/settings/integrations');
  });
});
