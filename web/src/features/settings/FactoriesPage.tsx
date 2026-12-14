import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState, Input, QueryError, SkeletonRows, Table, type Column, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { Department, Site, UserWithSites } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../shared/hooks/useApiError';

export function FactoriesPage() {
  const { t, i18n } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const sites = useQuery({ queryKey: ['sites'], queryFn: queries.sites, enabled: can('manageSites') });
  const users = useQuery({ queryKey: ['users'], queryFn: queries.users, enabled: can('manageSites') });
  const departments = useQuery({ queryKey: ['departments'], queryFn: queries.departments, enabled: can('manageSites') });
  const [form, setForm] = useState({ code: '', nameEn: '', nameAr: '' });
  const [dept, setDept] = useState({ siteId: '', nameEn: '', nameAr: '', managerUserId: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const create = useMutation({
    mutationFn: () => api('/sites', { method: 'POST', body: { ...form, code: form.code.trim().toUpperCase() } }),
    onSuccess: async () => { setForm({ code: '', nameEn: '', nameAr: '' }); setErrors({}); toast('success', t('settings.saved')); await queryClient.invalidateQueries(); },
    onError: (e) => { setErrors(fieldErrors(e)); toast('error', apiError(e)); },
  });
  const toggle = useMutation({
    mutationFn: (s: Site) => api(`/sites/${s.id}`, { method: 'PATCH', body: { active: !s.active } }),
    onSuccess: () => queryClient.invalidateQueries(),
    onError: (e) => toast('error', apiError(e)),
  });
  const assign = useMutation({
    mutationFn: ({ user, siteIds }: { user: UserWithSites; siteIds: string[] }) => api(`/users/${user.id}/sites`, { method: 'PUT', body: { siteIds } }),
    onSuccess: async () => { toast('success', t('settings.saved')); await queryClient.invalidateQueries({ queryKey: ['users'] }); },
    onError: (e) => toast('error', apiError(e)),
  });

  const createDept = useMutation({
    mutationFn: () =>
      queries.createDepartment({
        siteId: dept.siteId,
        nameEn: dept.nameEn,
        nameAr: dept.nameAr,
        managerUserId: dept.managerUserId || null,
      }),
    onSuccess: async () => { setDept({ siteId: '', nameEn: '', nameAr: '', managerUserId: '' }); toast('success', t('settings.saved')); await queryClient.invalidateQueries({ queryKey: ['departments'] }); },
    onError: (e) => toast('error', apiError(e)),
  });
  const setManager = useMutation({
    mutationFn: ({ id, managerUserId }: { id: string; managerUserId: string | null }) => queries.updateDepartment(id, { managerUserId }),
    onSuccess: async () => { toast('success', t('settings.saved')); await queryClient.invalidateQueries({ queryKey: ['departments'] }); },
    onError: (e) => toast('error', apiError(e)),
  });

  if (!can('manageSites')) return <EmptyState title={t('settings.noAccess')} />;
  if (sites.isLoading || users.isLoading || departments.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (sites.isError || users.isError || departments.isError) return <QueryError onRetry={() => { void sites.refetch(); void users.refetch(); void departments.refetch(); }} />;

  const siteRows = sites.data!.items;
  const siteColumns: Column<Site>[] = [
    { key: 'code', header: t('common.code'), render: (s) => s.code },
    { key: 'name', header: t('common.name'), render: (s) => (i18n.language === 'ar' ? s.nameAr : s.nameEn) },
    { key: 'state', header: t('common.status'), render: (s) => <Badge tone={s.active ? 'success' : 'neutral'}>{s.active ? t('common.active') : t('common.inactive')}</Badge> },
    { key: 'act', header: '', render: (s) => <Button size="sm" variant="secondary" onClick={() => toggle.mutate(s)}>{s.active ? t('common.inactive') : t('common.active')}</Button> },
  ];
  const onSubmit = (e: FormEvent) => { e.preventDefault(); create.mutate(); };

  return (
    <>
      <PageHeader title={t('settings.factoriesTitle')} subtitle={t('settings.factoriesSubtitle')} />
      <Card title={t('settings.newFactory')}>
        <form onSubmit={onSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))', gap: 'var(--space-4)', alignItems: 'end' }}>
          <Input label={t('common.code')} hint={t('settings.codeHint')} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} maxLength={8} pattern="[A-Za-z0-9]{1,8}" required error={errors.code} />
          <Input label={t('settings.nameEn')} value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} maxLength={120} required error={errors.nameEn} />
          <Input label={t('settings.nameAr')} value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} maxLength={120} required error={errors.nameAr} />
          <Button type="submit" loading={create.isPending}>{t('common.create')}</Button>
        </form>
      </Card>
      <Card flush><Table columns={siteColumns} rows={siteRows} rowKey={(s) => s.id} /></Card>
      <PageHeader title={t('settings.departmentsTitle')} subtitle={t('settings.departmentsSubtitle')} />
      <Card title={t('settings.newDepartment')}>
        <form
          onSubmit={(e) => { e.preventDefault(); createDept.mutate(); }}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))', gap: 'var(--space-4)', alignItems: 'end' }}
        >
          <label>
            <span className="field__label">{t('settings.factory')}</span>
            <select className="input" value={dept.siteId} onChange={(e) => setDept({ ...dept, siteId: e.target.value })} required aria-label={t('settings.factory')}>
              <option value="">{t('settings.chooseFactory')}</option>
              {siteRows.filter((s) => s.active).map((s) => (
                <option key={s.id} value={s.id}>{i18n.language === 'ar' ? s.nameAr : s.nameEn}</option>
              ))}
            </select>
          </label>
          <Input label={t('settings.nameEn')} value={dept.nameEn} onChange={(e) => setDept({ ...dept, nameEn: e.target.value })} maxLength={120} required />
          <Input label={t('settings.nameAr')} value={dept.nameAr} onChange={(e) => setDept({ ...dept, nameAr: e.target.value })} maxLength={120} required dir="rtl" />
          <label>
            <span className="field__label">{t('settings.departmentManager')}</span>
            <select className="input" value={dept.managerUserId} onChange={(e) => setDept({ ...dept, managerUserId: e.target.value })} aria-label={t('settings.departmentManager')}>
              <option value="">{t('settings.noManagerYet')}</option>
              {users.data!.items.map((u) => (
                <option key={u.id} value={u.id}>{u.fullName}</option>
              ))}
            </select>
          </label>
          <Button type="submit" loading={createDept.isPending}>{t('common.create')}</Button>
        </form>
      </Card>
      <Card flush>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t('settings.factory')}</th>
                <th scope="col">{t('common.name')}</th>
                <th scope="col">{t('settings.departmentManager')}</th>
              </tr>
            </thead>
            <tbody>
              {departments.data!.items.map((d: Department) => (
                <tr key={d.id}>
                  <td>{siteRows.find((s) => s.id === d.siteId)?.code ?? '—'}</td>
                  <td>{i18n.language === 'ar' ? d.nameAr : d.nameEn}</td>
                  <td>
                    <select
                      className="input"
                      aria-label={`${i18n.language === 'ar' ? d.nameAr : d.nameEn} ${t('settings.departmentManager')}`}
                      value={d.managerUserId ?? ''}
                      disabled={setManager.isPending}
                      onChange={(e) => setManager.mutate({ id: d.id, managerUserId: e.target.value || null })}
                    >
                      <option value="">{t('settings.noManagerYet')}</option>
                      {users.data!.items.map((u) => (
                        <option key={u.id} value={u.id}>{u.fullName}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {departments.data!.items.length === 0 && <EmptyState title={t('settings.noDepartments')} />}
      </Card>
      <PageHeader title={t('settings.usersTitle')} subtitle={t('settings.usersSubtitle')} />
      <Card flush>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th scope="col">{t('common.name')}</th>{siteRows.filter((s) => s.active).map((s) => <th key={s.id} scope="col">{s.code}</th>)}</tr></thead>
            <tbody>
              {users.data!.items.map((u) => (
                <tr key={u.id}>
                  <td>{u.fullName}<div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-subtle)' }}>{u.email}</div></td>
                  {siteRows.filter((s) => s.active).map((s) => (
                    <td key={s.id}>
                      <input
                        type="checkbox"
                        aria-label={`${u.fullName} ${s.code}`}
                        checked={u.siteIds.includes(s.id)}
                        disabled={assign.isPending}
                        onChange={(e) => assign.mutate({ user: u, siteIds: e.target.checked ? [...u.siteIds, s.id] : u.siteIds.filter((x) => x !== s.id) })}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
