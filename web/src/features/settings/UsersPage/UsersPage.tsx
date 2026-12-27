import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button, EmptyState, QueryError, SkeletonRows } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { api } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import type { Department, Site, UserWithSites } from '../../../shared/api/types';
import { useAuth } from '../../../shared/auth/AuthContext';
import { useUsersPageController } from './useUsersPageController';
import { UsersDialogs, UsersTable } from './UsersTable';

export function UsersPage() {
  const { t, i18n } = useTranslation();
  const { can, profile } = useAuth();
  const controller = useUsersPageController();
  const users = useQuery({ queryKey: ['users-admin'], queryFn: () => api<{ items: UserWithSites[] }>('/users?includeDisabled=1'), enabled: can('manageUserRoles') || can('users.suspend') || can('users.resetPassword') || can('security.sessions') || can('security.resetTwoFactor') });
  const sites = useQuery({ queryKey: ['sites'], queryFn: queries.sites, enabled: can('manageUserRoles') });
  const departments = useQuery({ queryKey: ['departments'], queryFn: queries.departments, enabled: can('manageUserRoles') });
  const admin = can('manageUserRoles');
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
      <UsersTable users={users.data!.items} admin={admin} profileId={profile?.id} topApproverCodes={topApproverCodes}
        permissions={permissions} siteCode={siteCode}
        onEdit={(u) => { controller.setEditing(u); controller.setEditRoles(u.roleCodes); }}
        onCaps={(u) => controller.setCapsFor(u)} onConfirm={(confirm) => controller.setConfirm(confirm)} />
      <UsersDialogs controller={controller} siteRows={siteRows} deptRows={deptRows} siteCode={siteCode} deptName={deptName} />
    </>
  );
}
