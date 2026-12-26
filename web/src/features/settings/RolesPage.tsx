import { Badge, Button, Card, EmptyState, QueryError, SkeletonRows, Table, type Column } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import type { RoleRecord } from '../../shared/api/types';
import { RoleFormDialog } from './RoleFormDialog';
import { useRolesPage } from './useRolesPage';
import './RolesPage.css';

const FLAGS = ['allSites', 'siteWideView', 'topApprover', 'adminGrantOnly', 'signupOffered'] as const;

export function RolesPage() {
  const state = useRolesPage();
  const { t } = state;
  if (!state.allowed) return <EmptyState title={t('settings.noAccess')} />;
  if (state.roles.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (state.roles.isError) return <QueryError onRetry={() => { void state.roles.refetch(); }} />;
  const flagBadges = (role: RoleRecord) => (
    <span style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
      {FLAGS.filter((flag) => role[flag]).map((flag) => <Badge key={flag} tone="neutral">{t(`rolesAdmin.flag.${flag}`)}</Badge>)}
      {role.claimScope !== 'none' && <Badge tone="neutral">{t(`rolesAdmin.claim.${role.claimScope}`)}</Badge>}
      {role.isSystem && <Badge tone="neutral">{t('rolesAdmin.system')}</Badge>}
    </span>
  );
  const columns: Column<RoleRecord>[] = [
    { key: 'name', header: t('common.name'), render: (role) => state.ar ? role.nameAr : role.nameEn },
    { key: 'code', header: t('common.code'), render: (role) => role.code },
    { key: 'flags', header: t('rolesAdmin.flags'), render: flagBadges },
    { key: 'caps', header: t('rolesAdmin.bundle'), render: (role) => role.capabilities.length },
    { key: 'holders', header: t('rolesAdmin.holders'), render: (role) => role.holderCount },
    { key: 'state', header: t('common.status'), render: (role) => <Badge tone={role.active ? 'success' : 'neutral'}>{role.active ? t('common.active') : t('common.inactive')}</Badge> },
    { key: 'act', header: '', render: (role) => <Button size="sm" variant="secondary" onClick={() => state.open(role)}>{t('common.edit')}</Button> },
  ];
  return (
    <>
      <PageHeader title={t('rolesAdmin.title')} subtitle={t('rolesAdmin.subtitle')} />
      <Card><Button onClick={() => state.open('new')}>{t('rolesAdmin.newRole')}</Button></Card>
      <Card flush><Table columns={columns} rows={state.roles.data!.items} rowKey={(role) => role.id} /></Card>
      {state.editing && <RoleFormDialog
        editing={state.editing} form={state.form} setForm={state.setForm}
        errors={state.errors} ar={state.ar} byArea={state.byArea}
        pending={state.save.isPending} onClose={() => state.setEditing(null)}
        onSave={() => state.save.mutate()} />}
    </>
  );
}
