import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { DashboardsPage } from './features/dashboards/DashboardsPage';
import { EmptyState, SkeletonRows } from './design-system/components';
import { useTranslation } from 'react-i18next';
import { ApprovalsPage } from './features/approvals/ApprovalsPage';
import { InboxPage } from './features/inbox/InboxPage';
import { LoginPage } from './features/auth/LoginPage';
import { DocumentDetailPage } from './features/documents/DocumentDetailPage';
import { DocumentFormPage } from './features/documents/DocumentFormPage';
import { DocumentListPage } from './features/documents/DocumentListPage';
import { HomePage } from './features/home/HomePage';
import { NotificationsPage } from './features/notifications/NotificationsPage';
import { FactoriesPage } from './features/settings/FactoriesPage';
import { DelegationsPage } from './features/settings/DelegationsPage';
import { UsersPage } from './features/settings/UsersPage';
import { AuditPage } from './features/settings/AuditPage';
import { NotificationPrefsPage } from './features/settings/NotificationPrefsPage';
import { AppShell } from './layout/AppShell';
import { RealtimeSync } from './shared/realtime/RealtimeSync';
import { useAuth } from './shared/auth/AuthContext';
import { tokenStore } from './shared/auth/token-store';

function Protected() {
  const { t } = useTranslation();
  const { profile, loading, restoring, can, signOut } = useAuth();
  if (restoring) return <SkeletonRows label={t('common.loading')} />;
  if (!tokenStore.getAccess()) return <Navigate to="/login" replace />;
  if (loading || !profile) return <SkeletonRows label={t('common.loading')} />;
  if (profile.sites.length === 0 && !can('allSites'))
    return <EmptyState title={t('auth.accessPending')} action={<button className="btn btn--secondary" onClick={() => void signOut()}>{t('topbar.signOut')}</button>} />;
  return (
    <>
      <RealtimeSync />
      <AppShell />
    </>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<Protected />}>
        <Route index element={<HomePage />} />
        <Route path="documents" element={<Outlet />}>
          <Route index element={<DocumentListPage scope="mine" />} />
          <Route path="all" element={<DocumentListPage scope="visible" />} />
          <Route path="new" element={<DocumentFormPage />} />
          <Route path=":id" element={<DocumentDetailPage />} />
          <Route path=":id/edit" element={<DocumentFormPage />} />
        </Route>
        <Route path="approvals" element={<ApprovalsPage />} />
        <Route path="inbox" element={<InboxPage />} />
        <Route path="dashboards" element={<DashboardsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings/factories" element={<FactoriesPage />} />
        <Route path="settings/users" element={<UsersPage />} />
        <Route path="settings/delegations" element={<DelegationsPage />} />
        <Route path="settings/audit" element={<AuditPage />} />
        <Route path="settings/notifications" element={<NotificationPrefsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
