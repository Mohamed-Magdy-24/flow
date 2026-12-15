import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, Dialog, EmptyState, Input, PasswordInput, QueryError, Select, SkeletonRows, Table, type Column, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { Department, Site, UserWithSites } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { CapabilitiesDialog } from './CapabilitiesDialog';
import { useApiError, useFieldErrors } from '../../shared/hooks/useApiError';

function RoleChecks({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  const { t, i18n } = useTranslation();
  const { profile, can } = useAuth();
  // Administrator-grant-only roles are claimed at sign-up; only the Administrator can assign them.
  // Which roles those are is catalogue data, served with the profile.
  const details = profile?.catalog?.roleDetails ?? [];
  const ROLE_CODES = details.filter((r) => can('users.delete') || !r.adminGrantOnly).map((r) => r.code);
  const roleName = (code: string) => {
    const detail = details.find((r) => r.code === code);
    return t(`roles.${code}`, { defaultValue: detail ? (i18n.language === 'ar' ? detail.nameAr : detail.nameEn) : code });
  };
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-2)' }}>
      {ROLE_CODES.map((code) => (
        <label key={code} style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={value.includes(code)}
            onChange={(e) => onChange(e.target.checked ? [...value, code] : value.filter((x) => x !== code))}
          />
          {roleName(code)}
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
  const users = useQuery({ queryKey: ['users-admin'], queryFn: () => api<{ items: UserWithSites[] }>('/users?includeDisabled=1'), enabled: can('manageUserRoles') || can('users.suspend') || can('users.resetPassword') || can('security.sessions') || can('security.resetTwoFactor') });
  const [confirm, setConfirm] = useState<null | { kind: 'suspend' | 'reactivate' | 'reset' | 'sessions' | 'delete' | 'twoFactor'; user: UserWithSites }>(null);
  const [tempPw, setTempPw] = useState<string | null>(null);
  /**
   * Every list of people, not only this page's. The department-manager picker reads ['users'] and the
   * Account access screen reads ['access-users']; a new account that appears in none of them leaves the
   * first user unable to pick the person they just created.
   */
  const refreshPeople = async () => {
    await queryClient.invalidateQueries({ queryKey: ['users-admin'] });
    await queryClient.invalidateQueries({ queryKey: ['users'] });
    await queryClient.invalidateQueries({ queryKey: ['access-users'] });
  };

  const accountAction = useMutation({
    mutationFn: async (c: { kind: 'suspend' | 'reactivate' | 'reset' | 'sessions' | 'delete' | 'twoFactor'; user: UserWithSites }) => {
      if (c.kind === 'suspend' || c.kind === 'reactivate') return api(`/access/users/${c.user.id}/status`, { method: 'PATCH', body: { status: c.kind === 'suspend' ? 'disabled' : 'active' } });
      if (c.kind === 'reset') return api<{ temporaryPassword: string }>(`/access/users/${c.user.id}/password-reset`, { method: 'POST' });
      if (c.kind === 'delete') return api(`/access/users/${c.user.id}`, { method: 'DELETE' });
      if (c.kind === 'twoFactor') return api(`/access/users/${c.user.id}/totp-reset`, { method: 'POST' });
      return api(`/access/users/${c.user.id}/sessions`, { method: 'DELETE' });
    },
    onSuccess: async (r, c) => {
      setConfirm(null);
      if (c.kind === 'reset') setTempPw((r as { temporaryPassword: string }).temporaryPassword);
      else toast('success', t('granular.done'));
      await refreshPeople();
    },
    onError: (e) => { setConfirm(null); toast('error', apiError(e)); },
  });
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
      await refreshPeople();
    },
    onError: (e) => { setErrors(fieldErrors(e)); toast('error', apiError(e)); },
  });
  const saveRoles = useMutation({
    mutationFn: () => api(`/users/${editing!.id}/roles`, { method: 'PUT', body: { roleCodes: editRoles } }),
    onSuccess: async () => { setEditing(null); toast('success', t('settings.saved')); await refreshPeople(); },
    onError: (e) => toast('error', apiError(e)),
  });

  const admin = can('manageUserRoles');
  if (!admin && !can('users.suspend') && !can('users.resetPassword') && !can('security.sessions') && !can('security.resetTwoFactor')) return <EmptyState title={t('settings.noAccessUsers')} />;
  if (users.isLoading || sites.isLoading || departments.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (users.isError || sites.isError || departments.isError) return <QueryError onRetry={() => { void users.refetch(); void sites.refetch(); void departments.refetch(); }} />;

  const siteCode = (id: string) => sites.data?.items.find((s: Site) => s.id === id)?.code ?? '?';
  const siteRows = sites.data?.items ?? [];
  const deptRows = departments.data?.items ?? [];
  const deptName = (d: Department) => (i18n.language === 'ar' ? d.nameAr : d.nameEn);

  // Accounts holding a top-approver role are not suspended, reset or deleted from this screen.
  const topApproverCodes = new Set((profile?.catalog?.roleDetails ?? []).filter((r) => r.topApprover).map((r) => r.code));
  const holdsTopApprover = (u: UserWithSites) => u.roleCodes.some((r) => topApproverCodes.has(r));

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
    { key: 'status', header: t('common.status'), render: (u) => (u.status === 'disabled' ? <Badge tone="warning">{t('granular.suspended')}</Badge> : <Badge tone="success">{t('granular.active')}</Badge>) },
    {
      key: 'act',
      header: '',
      render: (u) => (
        <span style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          {admin && (
            <Button size="sm" variant="secondary" onClick={() => { setEditing(u); setEditRoles(u.roleCodes); }}>
              {t('settings.editRoles')}
            </Button>
          )}
          {admin && !holdsTopApprover(u) && u.id !== profile?.id && (
            <Button size="sm" variant="secondary" onClick={() => setCapsFor(u)}>{t('capabilities.button')}</Button>
          )}
          {!holdsTopApprover(u) && u.id !== profile?.id && (
            <>
              {can('users.suspend') && <Button size="sm" variant="secondary" onClick={() => setConfirm({ kind: u.status === 'disabled' ? 'reactivate' : 'suspend', user: u })}>{t(u.status === 'disabled' ? 'granular.reactivate' : 'granular.suspend')}</Button>}
              {can('users.resetPassword') && <Button size="sm" variant="secondary" onClick={() => setConfirm({ kind: 'reset', user: u })}>{t('granular.resetPassword')}</Button>}
              {can('security.sessions') && <Button size="sm" variant="secondary" onClick={() => setConfirm({ kind: 'sessions', user: u })}>{t('granular.endSessions')}</Button>}
              {can('security.resetTwoFactor') && <Button size="sm" variant="secondary" onClick={() => setConfirm({ kind: 'twoFactor', user: u })}>{t('granular.resetTwoFactor')}</Button>}
              {can('users.delete') && u.id !== profile?.id && <Button size="sm" variant="danger" onClick={() => setConfirm({ kind: 'delete', user: u })}>{t('granular.deleteAccount')}</Button>}
            </>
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
        actions={admin ? <Button onClick={() => setCreating(true)}>{t('settings.newUser')}</Button> : undefined}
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
            <PasswordInput label={t('settings.password')} showLabel={t('common.showPassword')} hideLabel={t('common.hidePassword')} hint={t('settings.passwordHint')} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} maxLength={128} required error={errors.password} />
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
            {!createValid && (
              <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t('settings.createUserNeeds')}</p>
            )}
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

      {confirm && (
        <Dialog title={t(`granular.confirm.${confirm.kind}`, { name: confirm.user.fullName })} onClose={() => setConfirm(null)} actions={<><Button variant="ghost" onClick={() => setConfirm(null)}>{t('common.cancel')}</Button><Button variant="danger" loading={accountAction.isPending} onClick={() => accountAction.mutate(confirm)}>{t('common.confirm', { defaultValue: 'OK' })}</Button></>}>
          <p>{t(`granular.confirmBody.${confirm.kind}`)}</p>
        </Dialog>
      )}
      {tempPw && (
        <Dialog title={t('granular.tempPasswordTitle')} onClose={() => setTempPw(null)} actions={<Button onClick={() => setTempPw(null)}>{t('common.close', { defaultValue: 'Close' })}</Button>}>
          <p>{t('granular.tempPasswordNote')}</p>
          <code dir="ltr" style={{ display: 'block', padding: 'var(--space-3)', background: 'var(--color-surface-muted)', borderRadius: 'var(--radius-md)', fontSize: 'var(--text-lg)', userSelect: 'all' }}>{tempPw}</code>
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
