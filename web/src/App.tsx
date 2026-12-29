import { lazy, Suspense, type ReactNode } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import { DashboardsPage } from './features/dashboards/DashboardsPage';
import { EmptyState, LoadingMark } from './design-system/components';
import { useTranslation } from 'react-i18next';
import { useRequiredFieldReport } from './shared/forms/useRequiredFieldReport';
import { ApprovalsPage } from './features/approvals/ApprovalsPage';
import { TrackingPage } from './features/tracking/TrackingPage';
import { ArchivePage } from './features/archive/ArchivePage';
import { PortalPage } from './features/portal/PortalPage';
const NavisionModulePage = lazy(() => import('./features/navision/NavisionModulePage').then((m) => ({ default: m.NavisionModulePage })));
import { BudgetsPage } from './features/budgets/BudgetsPage';
import { MonitoringPage } from './features/monitoring/MonitoringPage';
const AdminHubPage = lazy(() => import('./features/settings/AdminHubPage').then((m) => ({ default: m.AdminHubPage })));
const GuidePage = lazy(() => import('./features/settings/GuidePage').then((m) => ({ default: m.GuidePage })));
const ConfigurationTransferPage = lazy(() => import('./features/settings/ConfigurationTransferPage').then((m) => ({ default: m.ConfigurationTransferPage })));
const CsvImportPage = lazy(() => import('./features/settings/CsvImportPage').then((m) => ({ default: m.CsvImportPage })));
import { InboxPage } from './features/inbox/InboxPage';
import { ProductivityPage } from './features/productivity/ProductivityPage';
import { LoginPage } from './features/auth/LoginPage';
import { DocumentDetailPage } from './features/documents/DocumentDetailPage';
import { DocumentFormPage } from './features/documents/DocumentFormPage';
import { DocumentListPage } from './features/documents/DocumentListPage';
import { PrintSheetPage } from './features/documents/PrintSheetPage';
import { HomePage } from './features/home/HomePage';
import { NotificationsPage } from './features/notifications/NotificationsPage';
const FactoriesPage = lazy(() => import('./features/settings/FactoriesPage').then((m) => ({ default: m.FactoriesPage })));
const MyActivityPage = lazy(() => import('./features/settings/MyActivityPage').then((m) => ({ default: m.MyActivityPage })));
const DelegationsPage = lazy(() => import('./features/settings/DelegationsPage').then((m) => ({ default: m.DelegationsPage })));
const UsersPage = lazy(() => import('./features/settings/UsersPage').then((m) => ({ default: m.UsersPage })));
const RolesPage = lazy(() => import('./features/settings/RolesPage').then((m) => ({ default: m.RolesPage })));
const AuditPage = lazy(() => import('./features/settings/AuditPage').then((m) => ({ default: m.AuditPage })));
const NotificationPrefsPage = lazy(() => import('./features/settings/NotificationPrefsPage').then((m) => ({ default: m.NotificationPrefsPage })));
import { AccountPage } from './features/account/AccountPage';
const SignaturesPage = lazy(() => import('./features/settings/SignaturesPage').then((m) => ({ default: m.SignaturesPage })));
const AccessPage = lazy(() => import('./features/settings/AccessPage').then((m) => ({ default: m.AccessPage })));
const PaperPermissionsPage = lazy(() => import('./features/settings/PaperPermissionsPage').then((m) => ({ default: m.PaperPermissionsPage })));
const RulesPage = lazy(() => import('./features/settings/RulesPage').then((m) => ({ default: m.RulesPage })));
const IntegrationsPage = lazy(() => import('./features/settings/IntegrationsPage').then((m) => ({ default: m.IntegrationsPage })));
const AccessRequestsPage = lazy(() => import('./features/settings/AccessRequestsPage').then((m) => ({ default: m.AccessRequestsPage })));
const PendingChangesPage = lazy(() => import('./features/settings/PendingChangesPage').then((m) => ({ default: m.PendingChangesPage })));
const DocTypesPage = lazy(() => import('./features/settings/DocTypesPage').then((m) => ({ default: m.DocTypesPage })));
const DocTypeEditorPage = lazy(() => import('./features/settings/DocTypeEditorPage').then((m) => ({ default: m.DocTypeEditorPage })));
const CyclesPage = lazy(() => import('./features/settings/CyclesPage').then((m) => ({ default: m.CyclesPage })));
const AutomationPage = lazy(() => import('./features/settings/AutomationPage').then((m) => ({ default: m.AutomationPage })));
const WorkflowsPage = lazy(() => import('./features/settings/automation/WorkflowsPage').then((m) => ({ default: m.WorkflowsPage })));
const RunsPage = lazy(() => import('./features/settings/automation/RunsPage').then((m) => ({ default: m.RunsPage })));
const WorkflowCanvasPage = lazy(() => import('./features/settings/automation/WorkflowCanvasPage').then((m) => ({ default: m.WorkflowCanvasPage })));
const TypeCanvasPage = lazy(() => import('./features/settings/TypeCanvasPage').then((m) => ({ default: m.TypeCanvasPage })));
const EtaSettingsPage = lazy(() => import('./features/eta/EtaSettingsPage').then((m) => ({ default: m.EtaSettingsPage })));
import { EtaPaperPage } from './features/eta/EtaPaperPage';
import { AppShell } from './layout/AppShell';
import { ExperienceGate } from './features/onboarding/ExperienceGate';
import { RealtimeSync } from './shared/realtime/RealtimeSync';
import { useAuth } from './shared/auth/AuthContext';
import { tokenStore } from './shared/auth/token-store';

function Protected() {
  const { t } = useTranslation();
  const { profile, loading, restoring } = useAuth();
  if (restoring) return <LoadingMark variant="screen" label={t('common.loading')} />;
  if (!tokenStore.getAccess()) return <Navigate to="/login" replace />;
  if (loading || !profile) return <LoadingMark variant="screen" label={t('common.loading')} />;
  return (
    <>
      <RealtimeSync />
      {/* First-login welcome, then new-role notice/tutorial, before the desk. */}
      <ExperienceGate>
        <AppShell />
      </ExperienceGate>
    </>
  );
}

/**
 * The printable sheet is the one screen that stands on its own: it is printed from the browser,
 * so it carries no sidebar, top bar or toast rail.
 */
function ProtectedSheet() {
  const { t } = useTranslation();
  const { profile, loading, restoring } = useAuth();
  if (restoring) return <LoadingMark variant="screen" label={t('common.loading')} />;
  if (!tokenStore.getAccess()) return <Navigate to="/login" replace />;
  if (loading || !profile) return <LoadingMark variant="screen" label={t('common.loading')} />;
  return <Outlet />;
}

/** An account with no location has no permissions yet: it sees how to get access instead of an empty desk. */
function Landing() {
  const { t } = useTranslation();
  const { profile, can } = useAuth();
  const navigate = useNavigate();
  if (profile && profile.sites.length === 0 && !can('allSites'))
    return (
      <EmptyState
        title={t('account.pendingTitle')}
        body={t('account.pendingText', { id: profile.publicId })}
        action={<button className="btn btn--secondary" onClick={() => navigate('/settings/account')}>{t('account.openSettings')}</button>}
      />
    );
  return <HomePage />;
}

type AuthState = ReturnType<typeof useAuth>;

/** Pages hidden from a role in the sidebar are also closed by address. */
function Guard({ allowed, children }: { allowed: (auth: AuthState) => boolean; children: ReactNode }) {
  const { t } = useTranslation();
  const auth = useAuth();
  if (!auth.profile) return null;
  if (!allowed(auth))
    return (
      <EmptyState
        title={t('common.noAccessPage')}
        action={<Link className="btn btn--secondary" to="/">{t('common.backHome')}</Link>}
      />
    );
  return <>{children}</>;
}

/** The same question the route asks: may this person approve, and is there a location to approve in. */
const canApprove = (auth: AuthState) =>
  !!auth.profile && auth.can('documents.approve') && (auth.profile.sites.length > 0 || auth.can('allSites'));

export function App() {
  useRequiredFieldReport();
  return (
    <Suspense fallback={<LoadingMark variant="screen" />}>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedSheet />}>
        <Route path="documents/:id/print" element={<PrintSheetPage />} />
      </Route>
      <Route element={<Protected />}>
        <Route index element={<Landing />} />
        <Route path="documents" element={<Outlet />}>
          <Route index element={<DocumentListPage scope="mine" />} />
          <Route path="all" element={<DocumentListPage scope="visible" />} />
          <Route path="new" element={<DocumentFormPage />} />
          <Route path=":id" element={<DocumentDetailPage />} />
          <Route path=":id/edit" element={<DocumentFormPage />} />
          <Route path=":id/eta" element={<Guard allowed={(a) => a.can('etaInvoice') || a.can('etaSubmit')}><EtaPaperPage /></Guard>} />
        </Route>
        <Route path="approvals" element={<Guard allowed={canApprove}><ApprovalsPage /></Guard>} />
        <Route path="inbox" element={<InboxPage />} />
        <Route path="dashboards" element={<Guard allowed={(a) => a.can('dashboards')}><DashboardsPage /></Guard>} />
        <Route path="tracking" element={<Guard allowed={(a) => a.can('tracking')}><TrackingPage /></Guard>} />
        <Route path="archive" element={<Guard allowed={(a) => a.can('archive')}><ArchivePage /></Guard>} />
        <Route path="portal" element={<Guard allowed={(a) => a.can('etaInvoice')}><PortalPage /></Guard>} />
        <Route path="navision/:integrationId/:sourceId" element={<Guard allowed={(a) => a.can('integrations.ownAccount') || a.can('admin.integrations') || a.can('archive')}><NavisionModulePage /></Guard>} />
        <Route path="budgets" element={<Guard allowed={(a) => a.can('budgets') || a.can('dashboards')}><BudgetsPage /></Guard>} />
        <Route path="monitoring" element={<Guard allowed={(a) => a.can('monitoring')}><MonitoringPage /></Guard>} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="reports" element={<ProductivityPage />} />
        <Route path="settings" element={<Guard allowed={(a) => a.can('manageSites') || a.can('manageUserRoles') || a.can('manageDocuments') || a.can('manageAccess') || a.can('admin.integrations') || a.can('integrations.ownAccount') || a.can('configTransfer') || a.can('viewAudit') || a.can('security.ownAudit') || a.can('manageDelegations') || a.can('delegations.selfRequest') || a.can('users.suspend') || a.can('users.resetPassword') || a.can('security.sessions') || a.can('security.resetTwoFactor')}><AdminHubPage /></Guard>} />
        {/* The Guide is for every signed-in person; its contents follow their role. */}
        <Route path="settings/guide" element={<GuidePage />} />
        {/* Locations is the screen's name now; the historical path keeps working. */}
        <Route path="settings/locations" element={<Guard allowed={(a) => a.can('manageSites')}><FactoriesPage /></Guard>} />
        <Route path="settings/factories" element={<Guard allowed={(a) => a.can('manageSites')}><FactoriesPage /></Guard>} />
        <Route path="settings/users" element={<Guard allowed={(a) => a.can('manageUserRoles') || a.can('users.suspend') || a.can('users.resetPassword') || a.can('security.sessions') || a.can('security.resetTwoFactor')}><UsersPage /></Guard>} />
        <Route path="settings/roles" element={<Guard allowed={(a) => a.can('manageUserRoles')}><RolesPage /></Guard>} />        <Route path="settings/my-activity" element={<Guard allowed={(a) => a.can('security.ownAudit')}><MyActivityPage /></Guard>} />
        <Route path="settings/delegations" element={<Guard allowed={(a) => a.can('manageDelegations') || a.can('delegations.selfRequest')}><DelegationsPage /></Guard>} />
        <Route path="settings/audit" element={<Guard allowed={(a) => a.can('viewAudit')}><AuditPage /></Guard>} />
        <Route path="settings/notifications" element={<NotificationPrefsPage />} />
        <Route path="settings/account" element={<AccountPage />} />
        <Route path="settings/signatures" element={<SignaturesPage />} />
        <Route path="settings/access" element={<Guard allowed={(a) => a.can('manageAccess')}><AccessPage /></Guard>} />
        <Route path="settings/paper-permissions" element={<Guard allowed={(a) => a.can('manageAccess')}><PaperPermissionsPage /></Guard>} />
        <Route path="settings/rules" element={<Guard allowed={(a) => a.can('rulesView') || a.can('rulesManage')}><RulesPage /></Guard>} />
        <Route path="settings/integrations" element={<Guard allowed={(a) => a.can('admin.integrations') || a.can('integrations.ownAccount') || (a.profile?.integrations?.usable ?? 0) > 0}><IntegrationsPage /></Guard>} />
        <Route path="settings/access-requests" element={<Guard allowed={(a) => a.can('manageAccess') || a.can('manageUserRoles')}><AccessRequestsPage /></Guard>} />
        <Route path="settings/pending-changes" element={<Guard allowed={(a) => a.can('rulesManage') || a.can('manageUserRoles') || a.can('manageAccess') || a.can('configTransfer')}><PendingChangesPage /></Guard>} />
        <Route path="settings/configuration" element={<Guard allowed={(a) => a.can('configTransfer')}><ConfigurationTransferPage /></Guard>} />
        <Route path="settings/csv-import" element={<Guard allowed={(a) => a.can('manageUserRoles') || a.can('documents.create')}><CsvImportPage /></Guard>} />
        <Route path="settings/document-types" element={<Guard allowed={(a) => a.can('manageDocuments')}><DocTypesPage /></Guard>} />
        <Route path="settings/document-types/:id" element={<Guard allowed={(a) => a.can('manageDocuments')}><DocTypeEditorPage /></Guard>} />
        <Route path="settings/document-types/:id/canvas" element={<Guard allowed={(a) => a.can('manageDocuments')}><TypeCanvasPage /></Guard>} />
        <Route path="settings/cycles" element={<Guard allowed={(a) => a.can('manageDocuments')}><CyclesPage /></Guard>} />
        <Route path="settings/automation" element={<Guard allowed={(a) => a.can('manageDocuments') || a.can('admin.automations')}><AutomationPage /></Guard>} />
        <Route path="settings/automation/runs" element={<Guard allowed={(a) => a.can('admin.automations')}><RunsPage /></Guard>} />
        <Route path="settings/automation/workflows" element={<Guard allowed={(a) => a.can('admin.automations')}><WorkflowsPage /></Guard>} />
        <Route path="settings/automation/workflows/:id" element={<Guard allowed={(a) => a.can('admin.automations')}><WorkflowCanvasPage /></Guard>} />
        <Route path="settings/e-invoicing" element={<Guard allowed={(a) => a.can('etaSettings')}><EtaSettingsPage /></Guard>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
