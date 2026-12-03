import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, Dialog, EmptyState, Input, Select, SkeletonRows, Table, useToast, type Column } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { Department, Site, UserWithSites } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { CapabilitiesDialog } from './CapabilitiesDialog';
import { useApiError, useFieldErrors } from '../../shared/hooks/useApiError';

function RoleChecks({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  const { t } = useTranslation();
  const { profile } = useAuth();
  // The CFO and GM roles are never granted through the app, so the picker does not offer them.
  const ROLE_CODES = (profile?.catalog?.roles ?? []).filter((r) => r !== 'cfo' && r !== 'gm');
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-2)' }}>
      {ROLE_CODES.map((code) => (
        <label key={code} style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={value.includes(code)}
            onChange={(e) => onChange(e.target.checked ? [...value, code] : value.filter((x) => x !== code))}
          />
          {t(`roles.${code}`, { defaultValue: code })}
        </label>
      ))}
    </div>
  );
}

export function UsersPage() {
  const { t, i18n } = useTranslation();
  const { can, profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const users = useQuery({ queryKey: ['users'], queryFn: queries.users, enabled: can('manageUserRoles') });
  const sites = useQuery({ queryKey: ['sites'], queryFn: queries.sites, enabled: can('manageUserRoles') });
  const departments = useQuery({ queryKey: ['departments'], queryFn: queries.departments, enabled: can('manageUserRoles') });
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<UserWithSites | null>(null);
  const [capsFor, setCapsFor] = useState<UserWithSites | null>(null);
  const [form, setForm] = useState({ fullName: '', email: '', password: '', departmentId: '' });
  const [roles, setRoles] = useState<string[]>(['standard_user']);
  const [siteIds, setSiteIds] = useState<string[]>([]);
  const [editRoles, setEditRoles] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const create = useMutation({
    mutationFn: () =>
      api('/users', {
        method: 'POST',
        body: { ...form, email: form.email.trim(), departmentId: form.departmentId || undefined, roleCodes: roles, siteIds },
      }),
    onSuccess: async () => {
      setCreating(false);
      setForm({ fullName: '', email: '', password: '', departmentId: '' });
      setRoles(['standard_user']);
      setSiteIds([]);
      setErrors({});
      toast('success', t('settings.saved'));
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (e) => { setErrors(fieldErrors(e)); toast('error', apiError(e)); },
  });
  const saveRoles = useMutation({
    mutationFn: () => api(`/users/${editing!.id}/roles`, { method: 'PUT', body: { roleCodes: editRoles } }),
    onSuccess: async () => { setEditing(null); toast('success', t('settings.saved')); await queryClient.invalidateQueries({ queryKey: ['users'] }); },
    onError: (e) => toast('error', apiError(e)),
  });

  if (!can('manageUserRoles')) return <EmptyState title={t('settings.noAccessUsers')} />;
  if (users.isLoading || sites.isLoading || departments.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (users.isError || sites.isError || departments.isError) return <EmptyState tone="error" title={t('errors.unknown')} />;

  const siteCode = (id: string) => sites.data!.items.find((s: Site) => s.id === id)?.code ?? '?';
  const siteRows = sites.data!.items;
  const deptRows = departments.data!.items;
  const deptName = (d: Department) => (i18n.language === 'ar' ? d.nameAr : d.nameEn);

  const columns: Column<UserWithSites>[] = [
    { key: 'name', header: t('common.name'), render: (u) => u.fullName },
    { key: 'email', header: t('settings.email'), render: (u) => u.email },
    {
      key: 'roles',
      header: t('settings.roles'),
      render: (u) => (
        <span style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
          {u.roleCodes.map((r) => <Badge key={r} tone="neutral">{t(`roles.${r}`, { defaultValue: r })}</Badge>)}
        </span>
      ),
    },
    { key: 'sites', header: t('settings.sites'), render: (u) => u.siteIds.map(siteCode).join(', ') || '—' },
    {
      key: 'act',
      header: '',
      render: (u) => (
        <span style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <Button size="sm" variant="secondary" onClick={() => { setEditing(u); setEditRoles(u.roleCodes); }}>
            {t('settings.editRoles')}
          </Button>
          {!u.roleCodes.includes('cfo') && !u.roleCodes.includes('gm') && u.id !== profile?.id && (
            <Button size="sm" variant="secondary" onClick={() => setCapsFor(u)}>{t('capabilities.button')}</Button>
          )}
        </span>
      ),
    },
  ];

  const createValid = form.fullName.trim().length >= 2 && /.+@.+\..+/.test(form.email.trim()) && form.password.length >= 8 && roles.length > 0;

  return (
    <>
      <PageHeader
        title={t('settings.usersPageTitle')}
        subtitle={t('settings.usersPageSubtitle')}
        actions={<Button onClick={() => setCreating(true)}>{t('settings.newUser')}</Button>}
      />
      <Card>
        <Table columns={columns} rows={users.data!.items} rowKey={(u) => u.id} />
      </Card>

      {creating && (
        <Dialog
          title={t('settings.newUser')}
          onClose={() => setCreating(false)}
          actions={
            <>
              <Button variant="ghost" onClick={() => setCreating(false)}>{t('common.cancel')}</Button>
              <Button disabled={!createValid} loading={create.isPending} onClick={() => create.mutate()}>{t('settings.createUser')}</Button>
            </>
          }
        >
          <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
            <Input label={t('common.name')} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} maxLength={200} required error={errors.fullName} />
            <Input label={t('settings.email')} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} maxLength={254} required error={errors.email} />
            <Input label={t('settings.password')} type="password" hint={t('settings.passwordHint')} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} maxLength={128} required error={errors.password} />
            <Select label={t('settings.department')} value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
              <option value="">{t('common.none')}</option>
              {deptRows.map((d) => (
                <option key={d.id} value={d.id}>{siteCode(d.siteId)} · {deptName(d)}</option>
              ))}
            </Select>
            <div>
              <div style={{ marginBottom: 'var(--space-2)', fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t('settings.roles')}</div>
              <RoleChecks value={roles} onChange={setRoles} />
            </div>
            <div>
              <div style={{ marginBottom: 'var(--space-2)', fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t('settings.sites')}</div>
              <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                {siteRows.map((s: Site) => (
                  <label key={s.id} style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={siteIds.includes(s.id)}
                      onChange={(e) => setSiteIds(e.target.checked ? [...siteIds, s.id] : siteIds.filter((x) => x !== s.id))}
                    />
                    {s.code}
                  </label>
                ))}
              </div>
            </div>
          </div>
        </Dialog>
      )}

      {capsFor && <CapabilitiesDialog user={capsFor} sites={sites.data?.items ?? []} onClose={() => setCapsFor(null)} />}

      {editing && (
        <Dialog
          title={t('settings.editRolesFor', { name: editing.fullName })}
          onClose={() => setEditing(null)}
          actions={
            <>
              <Button variant="ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</Button>
              <Button disabled={editRoles.length === 0} loading={saveRoles.isPending} onClick={() => saveRoles.mutate()}>{t('common.save')}</Button>
            </>
          }
        >
          <RoleChecks value={editRoles} onChange={setEditRoles} />
        </Dialog>
      )}
    </>
  );
}
