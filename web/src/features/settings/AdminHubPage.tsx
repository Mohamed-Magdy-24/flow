import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Badge, Card } from '../../design-system/components';
import { usePendingChangesCount } from './usePendingChanges';
import { PageHeader } from '../../layout/PageHeader';
import { useAuth } from '../../shared/auth/AuthContext';
import { visibleAdminLinks } from './adminHubLinks';
import './AdminHubPage.css';

/**
 * One door to administration. The daily work lives in the sidebar; everything that sets the
 * installation up lives here, in the order the administrator works in - the paper types first,
 * the Guide last - each row saying what the screen is for, so a person who does not already know
 * the name learns something by opening this page. Every screen keeps its route.
 */
export function AdminHubPage() {
  const { t } = useTranslation();
  const auth = useAuth();
  const visible = visibleAdminLinks(auth.can);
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
