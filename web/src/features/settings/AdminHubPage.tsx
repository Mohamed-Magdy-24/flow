import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeftRight, BookOpen, FileCog, FileUp, MapPin, Network, Plug, Receipt, ScrollText, ShieldCheck, UserCog, Users, Workflow, type LucideIcon,
} from 'lucide-react';
import { Badge, Card } from '../../design-system/components';
import { usePendingChangesCount } from './usePendingChanges';
import { PageHeader } from '../../layout/PageHeader';
import { useAuth } from '../../shared/auth/AuthContext';
import './AdminHubPage.css';

/**
 * One door to administration. The daily work lives in the sidebar; everything that sets the
 * installation up lives here, each row saying what the screen is for, so a person who does not
 * already know the name learns something by opening this page. Every screen keeps its route.
 * The Guide leads the list: it explains every row below, filtered by the reader's role.
 */
type Auth = ReturnType<typeof useAuth>;

const LINKS: { to: string; key: string; desc: string; icon: LucideIcon; allowed: (a: Auth) => boolean }[] = [
  { to: '/settings/guide', key: 'nav.guide', desc: 'admin.desc.guide', icon: BookOpen, allowed: () => true },
  { to: '/settings/users', key: 'nav.users', desc: 'admin.desc.users', icon: Users, allowed: (a) => a.can('manageUserRoles') || a.can('users.suspend') || a.can('users.resetPassword') || a.can('security.sessions') || a.can('security.resetTwoFactor') },
  { to: '/settings/roles', key: 'nav.roles', desc: 'admin.desc.roles', icon: UserCog, allowed: (a) => a.can('manageUserRoles') },  { to: '/settings/locations', key: 'nav.factories', desc: 'admin.desc.factories', icon: MapPin, allowed: (a) => a.can('manageSites') },
  { to: '/settings/document-types', key: 'nav.docTypes', desc: 'admin.desc.docTypes', icon: FileCog, allowed: (a) => a.can('manageDocuments') },
  { to: '/settings/cycles', key: 'nav.cycles', desc: 'admin.desc.cycles', icon: Workflow, allowed: (a) => a.can('manageDocuments') },
  { to: '/settings/automation', key: 'nav.automation', desc: 'admin.desc.automation', icon: Network, allowed: (a) => a.can('manageDocuments') },
  { to: '/settings/access', key: 'nav.access', desc: 'admin.desc.access', icon: ShieldCheck, allowed: (a) => a.can('manageAccess') },
  { to: '/settings/rules', key: 'nav.rules', desc: 'admin.desc.rules', icon: ShieldCheck, allowed: (a) => a.can('rulesView') || a.can('rulesManage') },
  { to: '/settings/paper-permissions', key: 'nav.paperPermissions', desc: 'admin.desc.paperPermissions', icon: ScrollText, allowed: (a) => a.can('manageAccess') },
  { to: '/settings/access-requests', key: 'nav.accessRequests', desc: 'admin.desc.accessRequests', icon: ShieldCheck, allowed: (a) => a.can('manageAccess') || a.can('manageUserRoles') },
  { to: '/settings/pending-changes', key: 'nav.pendingChanges', desc: 'admin.desc.pendingChanges', icon: ShieldCheck, allowed: (a) => a.can('rulesManage') || a.can('manageUserRoles') || a.can('manageAccess') || a.can('configTransfer') },
  { to: '/settings/e-invoicing', key: 'nav.eInvoicing', desc: 'admin.desc.eInvoicing', icon: Receipt, allowed: (a) => a.can('etaSettings') },
  { to: '/settings/integrations', key: 'nav.integrations', desc: 'admin.desc.integrations', icon: Plug, allowed: (a) => a.can('admin.integrations') || a.can('integrations.ownAccount') },
  { to: '/settings/configuration', key: 'nav.configTransfer', desc: 'admin.desc.configTransfer', icon: ArrowLeftRight, allowed: (a) => a.can('configTransfer') },
  { to: '/settings/csv-import', key: 'nav.csvImport', desc: 'admin.desc.csvImport', icon: FileUp, allowed: (a) => a.can('manageUserRoles') || a.can('documents.create') },
  { to: '/settings/delegations', key: 'nav.delegations', desc: 'admin.desc.delegations', icon: UserCog, allowed: (a) => a.can('manageDelegations') || a.can('delegations.selfRequest') },
  { to: '/settings/audit', key: 'nav.audit', desc: 'admin.desc.audit', icon: ScrollText, allowed: (a) => a.can('viewAudit') },
  { to: '/settings/my-activity', key: 'nav.myActivity', desc: 'admin.desc.myActivity', icon: ShieldCheck, allowed: (a) => a.can('security.ownAudit') },
];

export function AdminHubPage() {
  const { t } = useTranslation();
  const auth = useAuth();
  const visible = LINKS.filter((l) => l.allowed(auth));
  const pendingChanges = usePendingChangesCount();
  return (
    <>
      <PageHeader title={t('admin.title')} subtitle={t('admin.subtitle')} />
      <Card>
        <ul className="admin-hub">
          {visible.map((l) => {
            const Icon = l.icon;
            return (
              <li key={l.to}>
                <Link to={l.to} className="admin-hub__link">
                  <span className="admin-hub__icon" aria-hidden="true"><Icon size={18} /></span>
                  <span className="admin-hub__text">
                    <span className="admin-hub__name">{t(l.key)}</span>
                    <span className="admin-hub__desc">{t(l.desc)}</span>
                  </span>
                  {l.to === '/settings/pending-changes' && pendingChanges > 0 ? (
                    <span className="admin-hub__badge"><Badge tone="count">{pendingChanges}</Badge></span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
