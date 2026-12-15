import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Avatar, Badge, Button, Card, Dialog, EmptyState, QueryError, Select, SkeletonRows, Table, type Column, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { AccessUser } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';

import { DateText } from '../../shared/DateText';

function Checks({
  items,
  value,
  onChange,
  lockedReason,
}: {
  items: { key: string; label: string; locked?: boolean }[];
  value: string[];
  onChange: (v: string[]) => void;
  /** Why the locked rows cannot be ticked here, shown once under the group. */
  lockedReason?: string;
}) {
  return (
    <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-2)' }}>
        {items.map((i) => (
          <label
            key={i.key}
            style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', fontSize: 'var(--text-sm)', cursor: i.locked ? 'not-allowed' : 'pointer', opacity: i.locked ? 0.55 : 1 }}
            title={i.locked ? lockedReason : undefined}
          >
            <input
              type="checkbox"
              checked={value.includes(i.key)}
              disabled={i.locked === true}
              onChange={(e) => onChange(e.target.checked ? [...value, i.key] : value.filter((x) => x !== i.key))}
            />
            {i.label}
          </label>
        ))}
      </div>
      {lockedReason && items.some((i) => i.locked) && <div className="field__hint">{lockedReason}</div>}
    </div>
  );
}


export function AccessPage() {
  const { t, i18n } = useTranslation();
  const { can, profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const allowed = can('manageAccess');
  const users = useQuery({ queryKey: ['access-users'], queryFn: queries.accessUsers, enabled: allowed });
  const options = useQuery({ queryKey: ['access-options'], queryFn: queries.accessOptions, enabled: allowed });
  const [editing, setEditing] = useState<AccessUser | null>(null);
  // The server's own refusal, shown in place: a toast alone left a person with no idea which tick was wrong.
  const [refusal, setRefusal] = useState<string | null>(null);
  const [typeCodes, setTypeCodes] = useState<string[]>([]);
  const [siteIds, setSiteIds] = useState<string[]>([]);
  const [roleCodes, setRoleCodes] = useState<string[]>([]);
  const [departmentId, setDepartmentId] = useState('');
  const ar = i18n.language === 'ar';
  const canRoles = can('manageDocuments');

  const open = (u: AccessUser) => { setEditing(u); setTypeCodes(u.typeCodes); setSiteIds(u.siteIds); setRoleCodes(u.roleCodes); setDepartmentId(u.departmentId ?? ''); };
  const save = useMutation({
    mutationFn: () => api(`/access/users/${editing!.id}`, { method: 'PUT', body: { typeCodes, siteIds, departmentId: departmentId || null, ...(canRoles ? { roleCodes } : {}) } }),
    onSuccess: async () => {
      setEditing(null);
      toast('success', t('access.saved'));
      await queryClient.invalidateQueries({ queryKey: ['access-users'] });
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (e) => {
      const message = apiError(e);
      setRefusal(message);
      toast('error', message);
    },
  });

  if (!allowed) return <EmptyState title={t('settings.noAccess')} />;
  if (users.isLoading || options.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (users.isError || options.isError) return <QueryError onRetry={() => { void users.refetch(); void options.refetch(); }} />;

  const opt = options.data!;
  const typeLabel = (code: string) => t(`docTypes.${code}`, { defaultValue: opt.types.find((x) => x.code === code)?.[ar ? 'nameAr' : 'nameEn'] ?? code });
  const siteCode = (id: string) => opt.sites.find((s) => s.id === id)?.code ?? '?';
  // Top-approver roles are never granted from this dialog; administrator-grant-only roles are
  // shown locked. Both sets are catalogue flags, not a list in this file.
  const roleDetails = profile?.catalog?.roleDetails ?? [];
  const roleCatalog = roleDetails.filter((r) => !r.topApprover);
  const lockedRoles = roleDetails.filter((r) => r.adminGrantOnly);
  const roleName = (r: (typeof roleDetails)[number]) => t(`roles.${r.code}`, { defaultValue: ar ? r.nameAr : r.nameEn });
  const holdsApprovalRole = (u: AccessUser) => u.roleCodes.some((r) => r !== 'standard_user');
  const locked = editing ? holdsApprovalRole(editing) && !canRoles : false;

  const columns: Column<AccessUser>[] = [
    {
      key: 'user', header: t('access.user'),
      render: (u) => (
        <span style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
          <Avatar name={u.fullName} userId={u.id} hasPhoto={u.hasAvatar} />
          <span><div>{u.fullName}</div><div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-xs)' }}>{u.email}</div></span>
        </span>
      ),
    },
    { key: 'id', header: t('access.id'), render: (u) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{u.publicId}</span> },
    {
      key: 'status', header: t('access.status'),
      render: (u) => (u.roleCodes.length === 0 && u.typeCodes.length === 0 ? <Badge tone="warning">{t('access.pending')}</Badge> : <Badge tone="success">{t('access.active')}</Badge>),
    },
    {
      key: 'types', header: t('access.canCreate'),
      render: (u) => (u.typeCodes.length ? <span style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>{u.typeCodes.map((c) => <Badge key={c} tone="neutral">{typeLabel(c)}</Badge>)}</span> : '—'),
    },
    { key: 'sites', header: t('settings.sites'), render: (u) => u.siteIds.map(siteCode).join(', ') || '—' },
    { key: 'joined', header: t('access.joined'), render: (u) => <DateText value={u.createdAt} withTime /> },
    { key: 'act', header: '', render: (u) => <Button size="sm" variant="secondary" onClick={() => open(u)}>{t('access.edit')}</Button> },
  ];

  return (
    <>
      <PageHeader title={t('access.title')} subtitle={t('access.subtitle')} />
      <Card>{users.data!.items.length ? <Table columns={columns} rows={users.data!.items} rowKey={(u) => u.id} /> : <EmptyState title={t('access.noUsers')} />}</Card>
      {editing && (
        <Dialog
          title={t('access.editFor', { name: editing.fullName })}
          onClose={() => setEditing(null)}
          actions={
            <>
              <Button variant="ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</Button>
              <Button disabled={locked} loading={save.isPending} onClick={() => save.mutate()}>{t('common.save')}</Button>
            </>
          }
        >
          <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
            {locked && <div className="field__hint">{t('access.rolesLocked')}</div>}
            <div>
              <div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('access.types')}</div>
              <Checks items={opt.types.map((x) => ({ key: x.code, label: typeLabel(x.code) }))} value={typeCodes} onChange={setTypeCodes} />
            </div>
            <div>
              <div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('access.sites')}</div>
              <Checks items={opt.sites.map((s) => ({ key: s.id, label: `${s.code} · ${ar ? s.nameAr : s.nameEn}` }))} value={siteIds} onChange={setSiteIds} />
            </div>
            <Select label={t('settings.department')} hint={t('access.departmentHint')} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              <option value="">{t('common.none')}</option>
              {/* Departments of the chosen factories, plus the account's current one so it never shows as lost. */}
              {opt.departments.filter((d) => siteIds.includes(d.siteId) || d.id === departmentId).map((d) => (
                <option key={d.id} value={d.id}>{siteCode(d.siteId)} · {ar ? d.nameAr : d.nameEn}</option>
              ))}
            </Select>
            {canRoles && (
              <div>
                <div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('access.roles')}</div>
                {refusal && <div className="field__error" role="alert" style={{ marginBottom: 'var(--space-2)' }}>{refusal}</div>}
                <Checks
                  items={roleCatalog.map((r) => ({ key: r.code, label: roleName(r), locked: r.adminGrantOnly }))}
                  value={roleCodes}
                  onChange={setRoleCodes}
                  lockedReason={t('access.topRoleLocked', { roles: lockedRoles.map(roleName).join(', ') })}
                />
              </div>
            )}
          </div>
        </Dialog>
      )}
    </>
  );
}
