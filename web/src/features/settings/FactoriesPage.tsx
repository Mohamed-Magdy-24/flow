import { Button, Card, EmptyState, Input, QueryError, Select, SingleNameInput, SkeletonRows } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { DepartmentTable, FactoryTables, UserSiteTable } from './FactoriesParts';
import { useFactoriesPage } from './useFactoriesPage';

export function FactoriesPage() {
  const state = useFactoriesPage();
  const { t, i18n } = state;
  if (!state.allowed) return <EmptyState title={t('settings.noAccess')} />;
  if (state.sites.isLoading || state.users.isLoading || state.departments.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (state.sites.isError || state.users.isError || state.departments.isError) {
    return <QueryError onRetry={() => { void state.sites.refetch(); void state.users.refetch(); void state.departments.refetch(); }} />;
  }
  const siteRows = state.sites.data!.items;
  return (
    <>
      <PageHeader title={t('settings.factoriesTitle')} subtitle={t('settings.factoriesSubtitle')} />
      <Card title={t('settings.newFactory')}>
        <form onSubmit={state.onSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))', gap: 'var(--space-4)', alignItems: 'end' }}>
          <Input label={t('common.code')} hint={t('settings.codeHint')} value={state.form.code} onChange={(event) => state.setForm({ ...state.form, code: event.target.value })} maxLength={8} pattern="[A-Za-z0-9]{1,8}" required error={state.errors.code} />
          <SingleNameInput label={t('common.name')} value={state.form} onChange={(next) => state.setForm({ ...state.form, ...next })} required error={state.errors.nameEn ?? state.errors.nameAr} />
          <Button type="submit" loading={state.create.isPending}>{t('common.create')}</Button>
        </form>
      </Card>
      <FactoryTables
        sites={siteRows} users={state.users.data!.items} departments={state.departments.data!.items}
        onToggle={(site) => state.toggle.mutate(site)}
        onAssign={(user, siteIds) => state.assign.mutate({ user, siteIds })}
        onSetManager={(id, managerUserId) => state.setManager.mutate({ id, managerUserId })}
        togglePending={state.toggle.isPending} assignPending={state.assign.isPending} managerPending={state.setManager.isPending}
      />
      <PageHeader title={t('settings.departmentsTitle')} subtitle={t('settings.departmentsSubtitle')} />
      <Card title={t('settings.newDepartment')}>
        <form onSubmit={(event) => { event.preventDefault(); state.createDept.mutate(); }}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))', gap: 'var(--space-4)', alignItems: 'end' }}>
          <Select label={t('settings.factory')} required value={state.dept.siteId} onChange={(event) => state.setDept({ ...state.dept, siteId: event.target.value })}>
            <option value="">{t('settings.chooseFactory')}</option>
            {siteRows.filter((site) => site.active).map((site) => <option key={site.id} value={site.id}>{i18n.language === 'ar' ? site.nameAr : site.nameEn}</option>)}
          </Select>
          <SingleNameInput label={t('common.name')} value={state.dept} onChange={(next) => state.setDept({ ...state.dept, ...next })} required />
          <Select label={t('settings.departmentManager')} optional value={state.dept.managerUserId} onChange={(event) => state.setDept({ ...state.dept, managerUserId: event.target.value })}>
            <option value="">{t('settings.noManagerYet')}</option>
            {state.users.data!.items.map((user) => <option key={user.id} value={user.id}>{user.fullName}</option>)}
          </Select>
          <Button type="submit" loading={state.createDept.isPending}>{t('common.create')}</Button>
        </form>
      </Card>
      <DepartmentTable
        sites={siteRows} users={state.users.data!.items} departments={state.departments.data!.items}
        pending={state.setManager.isPending}
        onSetManager={(id, managerUserId) => state.setManager.mutate({ id, managerUserId })} />
      <PageHeader title={t('settings.usersTitle')} subtitle={t('settings.usersSubtitle')} />
      <UserSiteTable
        sites={siteRows} users={state.users.data!.items} pending={state.assign.isPending}
        onAssign={(user, siteIds) => state.assign.mutate({ user, siteIds })} />
    </>
  );
}
