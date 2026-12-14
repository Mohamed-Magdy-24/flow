import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Avatar, Badge, Button, Card, Dialog, EmptyState, QueryError, SkeletonRows, Textarea, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { AccessRequestItem } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';

import { DateText } from '../../shared/DateText';

function Checks({ items, value, onChange }: { items: { key: string; label: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-2)' }}>
      {items.map((i) => (
        <label key={i.key} style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
          <input type="checkbox" checked={value.includes(i.key)} onChange={(e) => onChange(e.target.checked ? [...value, i.key] : value.filter((x) => x !== i.key))} />
          {i.label}
        </label>
      ))}
    </div>
  );
}

/** The approver inbox: pending access requests with the requester's profile, then the answered ones. */
export function AccessRequestsPage() {
  const { t, i18n } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const ar = i18n.language === 'ar';
  const allowed = can('manageAccess') || can('manageUserRoles');
  const canRoles = can('manageUserRoles');
  const list = useQuery({ queryKey: ['access-requests'], queryFn: queries.accessRequests, enabled: allowed });
  const options = useQuery({ queryKey: ['access-request-options'], queryFn: queries.accessRequestOptions, enabled: allowed });
  const [editing, setEditing] = useState<AccessRequestItem | null>(null);
  const [rejecting, setRejecting] = useState<AccessRequestItem | null>(null);
  const [roleCodes, setRoleCodes] = useState<string[]>([]);
  const [typeCodes, setTypeCodes] = useState<string[]>([]);
  const [siteIds, setSiteIds] = useState<string[]>([]);
  const [capabilityKeys, setCapabilityKeys] = useState<string[]>([]);
  const [note, setNote] = useState('');

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['access-requests'] });
    await queryClient.invalidateQueries({ queryKey: ['access-users'] });
    await queryClient.invalidateQueries({ queryKey: ['users'] });
  };
  const act = useMutation({
    mutationFn: ({ id, action, body }: { id: string; action: 'approve' | 'reject'; body: unknown }) => api(`/access-requests/${id}/${action}`, { method: 'POST', body }),
    onSuccess: async () => { setEditing(null); setRejecting(null); toast('success', t('settings.saved')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });

  if (!allowed) return <EmptyState title={t('settings.noAccess')} />;
  if (list.isLoading || options.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (list.isError || options.isError) return <QueryError onRetry={() => { void list.refetch(); void options.refetch(); }} />;

  const opt = options.data!;
  const items = list.data!.items;
  const pendingItems = items.filter((x) => x.status === 'pending');
  const history = items.filter((x) => x.status !== 'pending');
  const typeLabel = (code: string) => t(`docTypes.${code}`, { defaultValue: opt.types.find((x) => x.code === code)?.[ar ? 'nameAr' : 'nameEn'] ?? code });
  const siteLabel = (id: string) => opt.sites.find((s) => s.id === id)?.code ?? '?';

  const openEdit = (r: AccessRequestItem) => {
    const cur = r.requester!;
    setEditing(r);
    setRoleCodes([...new Set([...cur.roleCodes, ...r.roleCodes])]);
    setTypeCodes([...new Set([...cur.typeCodes, ...r.typeCodes])]);
    setSiteIds([...new Set([...cur.siteIds, ...r.siteIds])]);
    setCapabilityKeys(r.capabilityKeys);
    setNote('');
  };

  const askedBadges = (r: AccessRequestItem) => (
    <div style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
      {r.roleCodes.map((x) => <Badge key={x} tone="info">{t(`roles.${x}`, { defaultValue: x })}</Badge>)}
      {r.typeCodes.map((x) => <Badge key={x} tone="info">{typeLabel(x)}</Badge>)}
      {r.siteIds.map((x) => <Badge key={x} tone="info">{siteLabel(x)}</Badge>)}
      {r.capabilityKeys.map((x) => <Badge key={x} tone="info">{t(`capabilities.name.${x}`, { defaultValue: x })}</Badge>)}
    </div>
  );

  return (
    <>
      <PageHeader title={t('req.title')} subtitle={t('req.subtitle')} />
      {pendingItems.length === 0 && history.length === 0 && <Card><EmptyState title={t('req.empty')} /></Card>}
      {pendingItems.map((r) => {
        const u = r.requester!;
        const needsTop = (r.roleCodes.length > 0 || r.capabilityKeys.length > 0) && !canRoles;
        return (
          <Card key={r.id} style={{ marginBlockEnd: 'var(--space-3)' }}>
            <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center', marginBlockEnd: 'var(--space-3)' }}>
              <Avatar name={u.fullName} userId={u.id} hasPhoto={u.hasAvatar} />
              <div>
                <div>{u.fullName} <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-xs)', fontVariantNumeric: 'tabular-nums' }}>{u.publicId}</span></div>
                <div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-xs)' }}>
                  {[u.jobTitle, u.departmentId ? (ar ? u.departmentNameAr : u.departmentNameEn) : null, u.siteCodes.join(', ') || null, u.email].filter(Boolean).join(' · ')}
                </div>
              </div>
              <span style={{ marginInlineStart: 'auto', color: 'var(--color-text-subtle)', fontSize: 'var(--text-xs)' }}><DateText value={r.createdAt} withTime /></span>
            </div>
            <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
              <div className="field__label">{t('req.current')}</div>
              <div style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
                {u.roleCodes.map((x) => <Badge key={x} tone="neutral">{t(`roles.${x}`, { defaultValue: x })}</Badge>)}
                {u.typeCodes.map((x) => <Badge key={x} tone="neutral">{typeLabel(x)}</Badge>)}
              </div>
              <div className="field__label">{t('req.askedFor')}</div>
              {askedBadges(r)}
              <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{r.reason}</div>
              {needsTop && <div className="field__hint">{t('req.needsTop')}</div>}
              <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'flex-end' }}>
                <Button variant="ghost" size="sm" onClick={() => setRejecting(r)}>{t('req.reject')}</Button>
                <Button variant="secondary" size="sm" onClick={() => openEdit(r)}>{t('req.edit')}</Button>
                <Button size="sm" disabled={needsTop} loading={act.isPending} onClick={() => act.mutate({ id: r.id, action: 'approve', body: {} })}>{t('req.approve')}</Button>
              </div>
            </div>
          </Card>
        );
      })}
      {history.length > 0 && (
        <Card>
          <h3 className="card__title">{t('req.history')}</h3>
          <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
            {history.map((r) => (
              <div key={r.id} style={{ display: 'grid', gap: 'var(--space-1)' }}>
                <span style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
                  <span>{r.requester!.fullName}</span>
                  <Badge tone={r.status === 'approved' ? 'success' : r.status === 'rejected' ? 'danger' : 'neutral'}>{t(`req.${r.status === 'cancelled' ? 'withdrawn' : r.status}`)}</Badge>
                  {r.decidedByName && <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{t('req.decidedBy', { name: r.decidedByName })}</span>}
                  <span style={{ marginInlineStart: 'auto', fontSize: 'var(--text-xs)', color: 'var(--color-text-subtle)' }}><DateText value={r.createdAt} withTime /></span>
                </span>
                {askedBadges(r)}
                {r.decisionNote && <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{r.decisionNote}</span>}
              </div>
            ))}
          </div>
        </Card>
      )}
      {editing && (
        <Dialog
          title={t('req.edit')}
          onClose={() => setEditing(null)}
          actions={
            <>
              <Button variant="ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</Button>
              <Button loading={act.isPending} onClick={() => act.mutate({ id: editing.id, action: 'approve', body: { roleCodes, typeCodes, siteIds, capabilityKeys, ...(note.trim() ? { note: note.trim() } : {}) } })}>{t('req.approve')}</Button>
            </>
          }
        >
          <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
            {canRoles && (
              <div>
                <div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('req.roles')}</div>
                <Checks items={opt.roles.map((r) => ({ key: r, label: t(`roles.${r}`, { defaultValue: r }) }))} value={roleCodes} onChange={setRoleCodes} />
              </div>
            )}
            <div>
              <div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('req.types')}</div>
              <Checks items={opt.types.map((x) => ({ key: x.code, label: typeLabel(x.code) }))} value={typeCodes} onChange={setTypeCodes} />
            </div>
            <div>
              <div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('req.sites')}</div>
              <Checks items={opt.sites.map((s) => ({ key: s.id, label: `${s.code} · ${ar ? s.nameAr : s.nameEn}` }))} value={siteIds} onChange={setSiteIds} />
            </div>
            {canRoles && editing.capabilityKeys.length > 0 && (
              <div>
                <div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('req.caps')}</div>
                <Checks items={editing.capabilityKeys.map((c) => ({ key: c, label: t(`capabilities.name.${c}`, { defaultValue: c }) }))} value={capabilityKeys} onChange={setCapabilityKeys} />
              </div>
            )}
            <Textarea label={t('req.note')} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
          </div>
        </Dialog>
      )}
      {rejecting && (
        <Dialog
          title={t('req.rejectTitle')}
          onClose={() => setRejecting(null)}
          actions={
            <>
              <Button variant="ghost" onClick={() => setRejecting(null)}>{t('common.cancel')}</Button>
              <Button variant="danger" loading={act.isPending} onClick={() => act.mutate({ id: rejecting.id, action: 'reject', body: note.trim() ? { note: note.trim() } : {} })}>{t('req.reject')}</Button>
            </>
          }
        >
          <Textarea label={t('req.note')} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
        </Dialog>
      )}
    </>
  );
}
