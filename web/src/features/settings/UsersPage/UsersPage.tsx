import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button, EmptyState, QueryError, SkeletonRows } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { queries } from '../../../shared/api/queries';
import type { Department, Site } from '../../../shared/api/types';
import { ALL_SITES, useAuth } from '../../../shared/auth/AuthContext';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { useUsersPageController } from './useUsersPageController';
import { UsersDialogs, UsersTable } from './UsersTable';
import './UsersPage.css';

export function UsersPage() {
  const { t, i18n } = useTranslation();
  const { can, profile, activeSite } = useAuth();
  const controller = useUsersPageController();
  const admin = can('manageUserRoles');
  const mySites = useMemo(() => profile?.sites ?? [], [profile?.sites]);
  // His section 8: employees are partitioned per location. The list follows the location being worked
  // in; only the user administrator may ask for every location at once.
  const { state, setter } = useViewModelState<{ site: string }>(() => ({
    site: activeSite !== ALL_SITES && activeSite ? activeSite : (admin ? 'all' : (mySites[0]?.id ?? '')),
  }));
  const site = state.site; const setSite = setter('site');
  const choices = useMemo(() => [
    ...mySites.map((s) => ({ value: s.id, label: i18n.language === 'ar' ? s.nameAr : s.nameEn })),
    ...(admin ? [{ value: 'all', label: t('topbar.allFactories') }] : []),
  ], [mySites, admin, i18n.language, t]);
  const users = useQuery({ queryKey: ['users-admin', site], queryFn: () => queries.usersAdmin(site), enabled: can('manageUserRoles') || can('users.suspend') || can('users.resetPassword') || can('security.sessions') || can('security.resetTwoFactor') });
  const sites = useQuery({ queryKey: ['sites'], queryFn: queries.sites, enabled: can('manageUserRoles') });
  const departments = useQuery({ queryKey: ['departments'], queryFn: queries.departments, enabled: can('manageUserRoles') });
  if (!admin && !can('users.suspend') && !can('users.resetPassword') && !can('security.sessions') && !can('security.resetTwoFactor')) return <EmptyState title={t('settings.noAccessUsers')} />;
  if (users.isLoading || sites.isLoading || departments.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (users.isError || sites.isError || departments.isError) return <QueryError onRetry={() => { void users.refetch(); void sites.refetch(); void departments.refetch(); }} />;

  const siteRows = sites.data?.items ?? [];
  const deptRows = departments.data?.items ?? [];
  const siteCode = (id: string) => siteRows.find((s: Site) => s.id === id)?.code ?? '?';
  const deptName = (d: Department) => (i18n.language === 'ar' ? d.nameAr : d.nameEn);
  const topApproverCodes = new Set((profile?.catalog?.roleDetails ?? []).filter((r) => r.topApprover).map((r) => r.code));
  const permissions = {
    suspend: can('users.suspend'),
    resetPassword: can('users.resetPassword'),
    sessions: can('security.sessions'),
    twoFactor: can('security.resetTwoFactor'),
    delete: can('users.delete'),
  };
  return (
    <>
      <PageHeader title={t('settings.usersPageTitle')} subtitle={t('settings.usersPageSubtitle')}
        actions={admin ? <Button onClick={() => controller.setCreating(true)}>{t('settings.newUser')}</Button> : undefined} />
      {choices.length > 1 && (
        <label className="users__site">
          <span>{t('settings.usersLocation')}</span>
          <select value={site} onChange={(e) => setSite(e.target.value)}>
            {choices.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </label>
      )}
      <UsersTable users={users.data!.items} admin={admin} profileId={profile?.id} topApproverCodes={topApproverCodes}
        permissions={permissions} siteCode={siteCode}
        onEdit={(u) => { controller.setEditing(u); controller.setEditRoles(u.roleCodes); }}
        onCaps={(u) => controller.setCapsFor(u)} onConfirm={(confirm) => controller.setConfirm(confirm)} />
      <UsersDialogs controller={controller} siteRows={siteRows} deptRows={deptRows} siteCode={siteCode} deptName={deptName} />
    </>
  );
}
