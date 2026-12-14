import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Card } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { useAuth } from '../../shared/auth/AuthContext';
import './AdminHubPage.css';

/**
 * One door to administration. The daily work lives in the sidebar; everything that sets the
 * installation up lives here, so a first-time user sees a short list of things to do rather than
 * nineteen links of equal weight. Every screen keeps the route it always had.
 */
type Auth = ReturnType<typeof useAuth>;

const LINKS: { to: string; key: string; allowed: (a: Auth) => boolean }[] = [
  { to: '/settings/users', key: 'nav.users', allowed: (a) => a.can('manageUserRoles') || a.can('users.suspend') || a.can('users.resetPassword') || a.can('security.sessions') },
  { to: '/settings/factories', key: 'nav.factories', allowed: (a) => a.can('manageSites') },
  { to: '/settings/document-types', key: 'nav.docTypes', allowed: (a) => a.can('manageDocuments') },
  { to: '/settings/cycles', key: 'nav.cycles', allowed: (a) => a.can('manageDocuments') },
  { to: '/settings/automation', key: 'nav.automation', allowed: (a) => a.can('manageDocuments') },
  { to: '/settings/access', key: 'nav.access', allowed: (a) => a.can('manageAccess') },
  { to: '/settings/paper-permissions', key: 'nav.paperPermissions', allowed: (a) => a.can('manageAccess') },
  { to: '/settings/access-requests', key: 'nav.accessRequests', allowed: (a) => a.can('manageAccess') || a.can('manageUserRoles') },
  { to: '/settings/integrations', key: 'nav.integrations', allowed: (a) => a.can('admin.integrations') },
  { to: '/settings/configuration', key: 'nav.configTransfer', allowed: (a) => a.can('configTransfer') },
  { to: '/settings/delegations', key: 'nav.delegations', allowed: (a) => a.can('manageDelegations') || a.can('delegations.selfRequest') },
  { to: '/settings/audit', key: 'nav.audit', allowed: (a) => a.can('viewAudit') },
  { to: '/settings/my-activity', key: 'nav.myActivity', allowed: (a) => a.can('security.ownAudit') },
];

export function AdminHubPage() {
  const { t } = useTranslation();
  const auth = useAuth();
  const visible = LINKS.filter((l) => l.allowed(auth));
  return (
    <>
      <PageHeader title={t('admin.title')} subtitle={t('admin.subtitle')} />
      <Card>
        <ul className="admin-hub">
          {visible.map((l) => (
            <li key={l.to}>
              <Link to={l.to} className="admin-hub__link">{t(l.key)}</Link>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
