import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, Dialog, EmptyState, Input, QueryError, Select, SkeletonRows, Table, type Column, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import type { RoleRecord } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../shared/hooks/useApiError';

/**
 * The role catalogue as data. A role is a name in both languages, a set of flags (every
 * factory, site-wide view, top approver, administrator-only grant, sign-up offering, claim
 * scope) and a default capability bundle. Creating one here makes it assignable, offered and
 * enforced at once; the server writes the bundle as rules in the same transaction and audits
 * every change. System roles can be edited but not deactivated; a custom role is deactivated,
 * never deleted.
 */

interface RoleForm {
  code: string;
  nameEn: string;
  nameAr: string;
  active: boolean;
  allSites: boolean;
  siteWideView: boolean;
  topApprover: boolean;
  adminGrantOnly: boolean;
  signupOffered: boolean;
  claimScope: RoleRecord['claimScope'];
  capabilities: string[];
}

const EMPTY: RoleForm = {
  code: '', nameEn: '', nameAr: '', active: true,
  allSites: false, siteWideView: false, topApprover: false,
  adminGrantOnly: false, signupOffered: false, claimScope: 'none', capabilities: [],
};

const FLAGS = ['allSites', 'siteWideView', 'topApprover', 'adminGrantOnly', 'signupOffered'] as const;

export function RolesPage() {
  const { t, i18n } = useTranslation();
  const { can, profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const allowed = can('manageUserRoles');
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => api<{ items: RoleRecord[] }>('/roles'), enabled: allowed });
  const [editing, setEditing] = useState<RoleRecord | 'new' | null>(null);
  const [form, setForm] = useState<RoleForm>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const ar = i18n.language === 'ar';
  const caps = (profile?.catalog?.capabilities ?? []).filter((c) => c.enforced);
  const byArea = caps.reduce<Record<string, typeof caps>>((acc, c) => ({ ...acc, [c.area]: [...(acc[c.area] ?? []), c] }), {});

  const open = (role: RoleRecord | 'new') => {
    setErrors({});
    setForm(role === 'new' ? EMPTY : {
      code: role.code, nameEn: role.nameEn, nameAr: role.nameAr, active: role.active,
      allSites: role.allSites, siteWideView: role.siteWideView, topApprover: role.topApprover,
      adminGrantOnly: role.adminGrantOnly, signupOffered: role.signupOffered,
      claimScope: role.claimScope, capabilities: [...role.capabilities],
    });
    setEditing(role);
  };

  const save = useMutation({
    mutationFn: () => {
      const { code, ...rest } = form;
      return editing === 'new'
        ? api('/roles', { method: 'POST', body: { code: code.trim().toLowerCase(), ...rest } })
        : api(`/roles/${code}`, { method: 'PUT', body: rest });
    },
    onSuccess: async () => {
      setEditing(null);
      toast('success', t('settings.saved'));
      // The catalogue feeds every role picker through /me, so refresh the profile too.
      await queryClient.invalidateQueries({ queryKey: ['roles'] });
      await queryClient.invalidateQueries({ queryKey: ['me'] });
    },
    onError: (e) => { setErrors(fieldErrors(e)); toast('error', apiError(e)); },
  });

  if (!allowed) return <EmptyState title={t('settings.noAccess')} />;
  if (roles.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (roles.isError) return <QueryError onRetry={() => { void roles.refetch(); }} />;

  const flagBadges = (r: RoleRecord) => (
    <span style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
      {FLAGS.filter((f) => r[f]).map((f) => <Badge key={f} tone="neutral">{t(`rolesAdmin.flag.${f}`)}</Badge>)}
      {r.claimScope !== 'none' && <Badge tone="neutral">{t(`rolesAdmin.claim.${r.claimScope}`)}</Badge>}
      {r.isSystem && <Badge tone="neutral">{t('rolesAdmin.system')}</Badge>}
    </span>
  );

  const columns: Column<RoleRecord>[] = [
    { key: 'name', header: t('common.name'), render: (r) => (ar ? r.nameAr : r.nameEn) },
    { key: 'code', header: t('common.code'), render: (r) => r.code },
    { key: 'flags', header: t('rolesAdmin.flags'), render: flagBadges },
    { key: 'caps', header: t('rolesAdmin.bundle'), render: (r) => r.capabilities.length },
    { key: 'holders', header: t('rolesAdmin.holders'), render: (r) => r.holderCount },
    { key: 'state', header: t('common.status'), render: (r) => <Badge tone={r.active ? 'success' : 'neutral'}>{r.active ? t('common.active') : t('common.inactive')}</Badge> },
    { key: 'act', header: '', render: (r) => <Button size="sm" variant="secondary" onClick={() => open(r)}>{t('common.edit')}</Button> },
  ];

  const check = (label: string, checked: boolean, onChange: (next: boolean) => void, hint?: string) => (
    <label style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'flex-start', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}{hint && <span style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: 'var(--text-xs)' }}>{hint}</span>}</span>
    </label>
  );

  return (
    <>
      <PageHeader title={t('rolesAdmin.title')} subtitle={t('rolesAdmin.subtitle')} />
      <Card>
        <Button onClick={() => open('new')}>{t('rolesAdmin.newRole')}</Button>
      </Card>
      <Card flush><Table columns={columns} rows={roles.data!.items} rowKey={(r) => r.id} /></Card>
      {editing && (
        <Dialog
          title={editing === 'new' ? t('rolesAdmin.newRole') : t('rolesAdmin.editRole', { name: ar ? form.nameAr : form.nameEn })}
          onClose={() => setEditing(null)}
          wide
          actions={
            <>
              <Button variant="ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</Button>
              <Button loading={save.isPending} onClick={() => save.mutate()}>{t('common.save')}</Button>
            </>
          }
        >
          <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))', gap: 'var(--space-4)' }}>
              <Input
                label={t('common.code')} hint={t('rolesAdmin.codeHint')} value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })} maxLength={60}
                pattern="[a-z][a-z0-9_]{1,59}" required disabled={editing !== 'new'} error={errors.code}
              />
              <Input label={t('settings.nameEn')} value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} maxLength={120} required error={errors.nameEn} />
              <Input label={t('settings.nameAr')} value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} maxLength={120} required error={errors.nameAr} />
            </div>
            <fieldset style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: 'var(--space-3)', display: 'grid', gap: 'var(--space-2)' }}>
              <legend style={{ fontSize: 'var(--text-sm)' }}>{t('rolesAdmin.flags')}</legend>
              {FLAGS.map((f) => check(t(`rolesAdmin.flag.${f}`), form[f], (next) => setForm({ ...form, [f]: next }), t(`rolesAdmin.flagHint.${f}`)))}
              {editing !== 'new' && !(editing as RoleRecord).isSystem &&
                check(t('common.active'), form.active, (next) => setForm({ ...form, active: next }), t('rolesAdmin.activeHint'))}
              <Select label={t('rolesAdmin.claimScope')} value={form.claimScope} onChange={(e) => setForm({ ...form, claimScope: e.target.value as RoleForm['claimScope'] })}>
                {(['none', 'global', 'factory', 'department'] as const).map((scope) => (
                  <option key={scope} value={scope}>{t(`rolesAdmin.claim.${scope}`)}</option>
                ))}
              </Select>
            </fieldset>
            <fieldset style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: 'var(--space-3)', display: 'grid', gap: 'var(--space-3)' }}>
              <legend style={{ fontSize: 'var(--text-sm)' }}>{t('rolesAdmin.bundle')}</legend>
              <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t('rolesAdmin.bundleHint')}</p>
              {Object.entries(byArea).map(([area, items]) => (
                <div key={area} style={{ display: 'grid', gap: 'var(--space-2)' }}>
                  <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t(`capabilities.area.${area}`)}</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-2)' }}>
                    {items.map((c) => check(
                      t(`capabilities.name.${c.key}`, { defaultValue: c.key }),
                      form.capabilities.includes(c.key),
                      (next) => setForm({ ...form, capabilities: next ? [...form.capabilities, c.key] : form.capabilities.filter((k) => k !== c.key) }),
                    ))}
                  </div>
                </div>
              ))}
            </fieldset>
          </div>
        </Dialog>
      )}
    </>
  );
}
