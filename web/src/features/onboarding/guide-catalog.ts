/**
 * The one catalogue behind the Guide page and the first-login setup tutorial.
 *
 * Every entry names the exact route that configures or uses the feature and the
 * capabilities that make it visible. Visibility is decided by the same authority
 * the routes use — the server's effective-capability answer (`can`) — never by a
 * role list kept on the screen, so a person only ever reads about, and is only
 * ever sent to, screens they may actually open. An entry with no capabilities is
 * for every signed-in person.
 *
 * Routes keep their historical paths where the API/DB still say "site/factory"
 * (`/settings/factories` still works); the Guide links to the Location-named
 * alias `/settings/locations`, which renders the same screen.
 */
export interface GuideAudience {
  can: (action: string) => boolean;
  /** Connections this account can already use, for the integrations entry. */
  integrationsUsable?: number;
}

export interface GuideEntry {
  id: string;
  /** Exact in-app route the entry's button opens. */
  route: string;
  /** Visible when the person holds any of these; empty means everyone. */
  anyOf: readonly string[];
  /** Also visible when the person has a usable integration connection. */
  orUsableIntegration?: boolean;
  /**
   * The entry's button starts the step-by-step walk inside the Guide page instead of navigating.
   * `setup` walks the administrator's own order. His section 6: "Start here ... goes to the
   * onboarding screen, and that is completely wrong. It must open the Guide page itself."
   */
  walk?: 'setup';
}

const entry = (
  id: string, route: string, anyOf: readonly string[] = [],
  orUsableIntegration = false, walk?: 'setup',
): GuideEntry => ({
  id,
  route,
  anyOf,
  ...(orUsableIntegration ? { orUsableIntegration } : {}),
  ...(walk ? { walk } : {}),
});

const USER_ADMIN = ['manageUserRoles', 'users.suspend', 'users.resetPassword', 'security.sessions', 'security.resetTwoFactor'] as const;

export const GUIDE_ENTRIES: readonly GuideEntry[] = [
  entry('account', '/settings/account'),
  entry('accountSecurity', '/settings/account'),
  entry('access', '/settings/access', ['manageAccess']),
  entry('accessRequests', '/settings/access-requests', ['manageAccess', 'manageUserRoles']),
  entry('allDocuments', '/documents/all', ['documents.approve']),
  entry('approvals', '/approvals', ['documents.approve']),
  entry('archive', '/archive', ['archive']),
  entry('audit', '/settings/audit', ['viewAudit']),
  entry('automation', '/settings/automation', ['manageDocuments', 'admin.automations']),
  entry('budgets', '/budgets', ['budgets', 'dashboards']),
  entry('canvas', '/settings/cycles', ['manageDocuments']),
  entry('configTransfer', '/settings/configuration', ['configTransfer']),
  entry('csvImport', '/settings/csv-import', ['manageUserRoles', 'documents.create']),
  entry('cycles', '/settings/cycles', ['manageDocuments']),
  entry('dashboards', '/dashboards', ['dashboards']),
  entry('delegations', '/settings/delegations', ['manageDelegations', 'delegations.selfRequest']),
  entry('departments', '/settings/locations', ['manageSites']),
  entry('dependentPapers', '/documents'),
  entry('documentTypes', '/settings/document-types', ['manageDocuments']),
  entry('eInvoicing', '/settings/e-invoicing', ['etaSettings']),
  entry('emailPaper', '/reports'),
  entry('home', '/'),
  entry('inbox', '/inbox', ['communication.dm']),
  entry('integrations', '/settings/integrations', ['admin.integrations', 'integrations.ownAccount'], true),
  entry('liveGraph', '/documents'),
  entry('locations', '/settings/locations', ['manageSites']),
  entry('monitoring', '/monitoring', ['monitoring', 'monitoringDepartment']),
  entry('myActivity', '/settings/my-activity', ['security.ownAudit']),
  entry('myDocuments', '/documents'),
  entry('navisionLink', '/settings/integrations', ['admin.integrations', 'integrations.ownAccount'], true),
  entry('newDocument', '/documents/new'),
  entry('notificationPrefs', '/settings/notifications'),
  entry('notifications', '/notifications'),
  entry('paperPermissions', '/settings/paper-permissions', ['manageAccess']),
  entry('paperTools', '/documents'),
  entry('pdfForm', '/settings/document-types', ['manageDocuments']),
  entry('portal', '/portal', ['etaInvoice']),
  entry('productionOps', '/settings/audit', ['viewAudit']),
  entry('resilience', '/documents/new'),
  entry('roles', '/settings/roles', ['manageUserRoles']),
  entry('scanForm', '/settings/document-types', ['manageDocuments']),
  entry('rules', '/settings/rules', ['rulesView', 'rulesManage']),
  entry('securityReference', '/settings/audit', ['viewAudit']),
  entry('signatures', '/settings/signatures'),
  entry('sso', '/settings/account', USER_ADMIN),
  entry('startHere', '/settings/guide', [], false, 'setup'),
  entry('subflowNode', '/settings/cycles', ['manageDocuments']),
  entry('tracking', '/tracking', ['tracking']),
  entry('transferPaper', '/documents'),
  entry('users', '/settings/users', USER_ADMIN),
  entry('whatsapp', '/reports'),
];

export function guideEntryVisible(e: GuideEntry, audience: GuideAudience): boolean {
  if (e.anyOf.length === 0) return true;
  if (e.anyOf.some((action) => audience.can(action))) return true;
  return e.orUsableIntegration === true && (audience.integrationsUsable ?? 0) > 0;
}

export function visibleGuideEntries(audience: GuideAudience): GuideEntry[] {
  return GUIDE_ENTRIES.filter((e) => guideEntryVisible(e, audience));
}

/**
 * The order an administrator sets an installation up in, and the order the Guide shows first.
 *
 * The software is paper-based (his line 322): a paper type comes before the cycle that moves it, the
 * cycle before the roles and rules that decide who may touch it, and the people last. Everything else
 * stays A to Z below. A person who may not configure a step never sees it: the list is filtered by the
 * same capabilities the routes check, and this order is applied only to what is left.
 */
export const GUIDE_SETUP_ORDER: readonly string[] = [
  'documentTypes',
  'cycles',
  'automation',
  'roles',
  'access',
  'rules',
  'paperPermissions',
  'users',
  'locations',
];

/** Splits what a person may read into the setup steps, in build order, and everything else. */
export function splitGuideEntries<T extends { id: string }>(entries: readonly T[]): { setup: T[]; rest: T[] } {
  const rank = (id: string) => GUIDE_SETUP_ORDER.indexOf(id);
  const setup = entries.filter((e) => rank(e.id) >= 0).sort((a, b) => rank(a.id) - rank(b.id));
  return { setup, rest: entries.filter((e) => rank(e.id) < 0) };
}

/** One screen of the first-login flow: welcome screens, then setup steps in build order. */
export interface OnboardingStep {
  id: string;
  kind: 'welcome' | 'setup';
  /** Route the step's "open" button jumps to; welcome screens have none. */
  route?: string;
  anyOf: readonly string[];
  orUsableIntegration?: boolean;
}

const step = (
  id: string,
  kind: OnboardingStep['kind'],
  route?: string,
  anyOf: readonly string[] = [],
  orUsableIntegration = false,
): OnboardingStep => ({ id, kind, ...(route ? { route } : {}), anyOf, ...(orUsableIntegration ? { orUsableIntegration } : {}) });

/**
 * Build order is the order an installation actually comes up in: a location to
 * belong to, people and roles inside it, departments, the paper types and their
 * approval cycles, your own signature, then outside connections. Steps a person
 * may not configure are not shown to them at all.
 */
export const ONBOARDING_STEPS: readonly OnboardingStep[] = [
  step('welcome', 'welcome'),
  step('cycle', 'welcome'),
  step('privacy', 'welcome'),
  step('location', 'setup', '/settings/locations', ['manageSites']),
  step('usersRoles', 'setup', '/settings/users', ['manageUserRoles']),
  step('departments', 'setup', '/settings/locations', ['manageSites']),
  step('documentTypesCycles', 'setup', '/settings/document-types', ['manageDocuments']),
  step('canvasTest', 'setup', '/settings/cycles', ['manageDocuments']),
  step('signatures', 'setup', '/settings/signatures'),
  step('integrations', 'setup', '/settings/integrations', ['admin.integrations', 'integrations.ownAccount', 'etaSettings'], true),
  step('firstPaper', 'setup', '/documents/new'),
  step('ready', 'setup', '/settings/guide'),
];

export function visibleOnboardingSteps(audience: GuideAudience): OnboardingStep[] {
  return ONBOARDING_STEPS.filter((s) =>
    guideEntryVisible({ id: s.id, route: s.route ?? '/', anyOf: s.anyOf, orUsableIntegration: s.orUsableIntegration }, audience),
  );
}
