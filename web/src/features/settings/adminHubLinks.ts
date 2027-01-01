import {
  ArrowLeftRight, BookOpen, FileCog, FileUp, MapPin, Network, Plug, Receipt, ScrollText, ShieldCheck, UserCog, Users, Workflow,
  type LucideIcon,
} from 'lucide-react';

/**
 * The rows of Settings, in the order an administrator actually works in.
 *
 * The software is paper-based (his line 322): a paper type comes first, because nothing else in the
 * installation means anything until there is a paper to raise. Its cycle and its automation follow it,
 * then the roles and rules that decide who may touch the paper, then the people who hold those roles,
 * then the machinery around them. The Guide is the explanation of this page, so it stands last and is
 * not where a screen is meant to be found.
 *
 * Every row keeps its route and its own capability: a person sees a row only when he holds a
 * capability that opens the screen behind it, which is the same answer the route guard uses.
 */
export interface AdminLink {
  to: string;
  key: string;
  desc: string;
  icon: LucideIcon;
  allowed: (auth: { can: (action: string) => boolean }) => boolean;
}

const manageDocs = (a: { can: (action: string) => boolean }) => a.can('manageDocuments');
const userAdmin = (a: { can: (action: string) => boolean }) =>
  a.can('manageUserRoles') || a.can('users.suspend') || a.can('users.resetPassword') || a.can('security.sessions') || a.can('security.resetTwoFactor');

export const ADMIN_LINKS: readonly AdminLink[] = [
  { to: '/settings/document-types', key: 'nav.docTypes', desc: 'admin.desc.docTypes', icon: FileCog, allowed: manageDocs },
  { to: '/settings/cycles', key: 'nav.cycles', desc: 'admin.desc.cycles', icon: Workflow, allowed: manageDocs },
  { to: '/settings/automation', key: 'nav.automation', desc: 'admin.desc.automation', icon: Network, allowed: manageDocs },
  { to: '/settings/roles', key: 'nav.roles', desc: 'admin.desc.roles', icon: UserCog, allowed: (a) => a.can('manageUserRoles') },
  { to: '/settings/access', key: 'nav.access', desc: 'admin.desc.access', icon: ShieldCheck, allowed: (a) => a.can('manageAccess') },
  { to: '/settings/rules', key: 'nav.rules', desc: 'admin.desc.rules', icon: ShieldCheck, allowed: (a) => a.can('rulesView') || a.can('rulesManage') },
  { to: '/settings/paper-permissions', key: 'nav.paperPermissions', desc: 'admin.desc.paperPermissions', icon: ScrollText, allowed: (a) => a.can('manageAccess') },
  { to: '/settings/users', key: 'nav.users', desc: 'admin.desc.users', icon: Users, allowed: userAdmin },
  { to: '/settings/locations', key: 'nav.factories', desc: 'admin.desc.factories', icon: MapPin, allowed: (a) => a.can('manageSites') },
  { to: '/settings/access-requests', key: 'nav.accessRequests', desc: 'admin.desc.accessRequests', icon: ShieldCheck, allowed: (a) => a.can('manageAccess') || a.can('manageUserRoles') },
  { to: '/settings/pending-changes', key: 'nav.pendingChanges', desc: 'admin.desc.pendingChanges', icon: ShieldCheck, allowed: (a) => a.can('rulesManage') || a.can('manageUserRoles') || a.can('manageAccess') || a.can('configTransfer') },
  { to: '/settings/e-invoicing', key: 'nav.eInvoicing', desc: 'admin.desc.eInvoicing', icon: Receipt, allowed: (a) => a.can('etaSettings') },
  { to: '/settings/integrations', key: 'nav.integrations', desc: 'admin.desc.integrations', icon: Plug, allowed: (a) => a.can('admin.integrations') || a.can('integrations.ownAccount') },
  { to: '/settings/configuration', key: 'nav.configTransfer', desc: 'admin.desc.configTransfer', icon: ArrowLeftRight, allowed: (a) => a.can('configTransfer') },
  { to: '/settings/csv-import', key: 'nav.csvImport', desc: 'admin.desc.csvImport', icon: FileUp, allowed: (a) => a.can('manageUserRoles') || a.can('documents.create') },
  { to: '/settings/delegations', key: 'nav.delegations', desc: 'admin.desc.delegations', icon: UserCog, allowed: (a) => a.can('manageDelegations') || a.can('delegations.selfRequest') },
  { to: '/settings/audit', key: 'nav.audit', desc: 'admin.desc.audit', icon: ScrollText, allowed: (a) => a.can('viewAudit') },
  { to: '/settings/my-activity', key: 'nav.myActivity', desc: 'admin.desc.myActivity', icon: ShieldCheck, allowed: (a) => a.can('security.ownAudit') },
  { to: '/settings/guide', key: 'nav.guide', desc: 'admin.desc.guide', icon: BookOpen, allowed: () => true },
];

/** The rows this person may open, in the same order, decided by the capabilities the routes check. */
export function visibleAdminLinks(can: (action: string) => boolean): AdminLink[] {
  return ADMIN_LINKS.filter((link) => link.allowed({ can }));
}
