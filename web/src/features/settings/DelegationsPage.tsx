import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DateText } from '../../shared/DateText';
import { DateTimeField } from '../../shared/DateTimeField';
import { DirectionalPair } from '../../shared/DirectionalText';
import { Badge, Button, Card, Dialog, EmptyState, QueryError, Select, SkeletonRows, Table, Textarea, type Column, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { Delegation } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';


export function DelegationsPage() {
  const { t } = useTranslation();
  const { profile, can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const canManageOthers = can('manageDelegations');
  const delegations = useQuery({ queryKey: ['delegations'], queryFn: queries.delegations, enabled: canManageOthers });
  const contacts = useQuery({ queryKey: ['dm-contacts'], queryFn: queries.dmContacts, enabled: canManageOthers });
  const users = useQuery({ queryKey: ['users'], queryFn: queries.users, enabled: canManageOthers });
  const [creating, setCreating] = useState(false);
  const [asking, setAsking] = useState(false);
  const [askNote, setAskNote] = useState('');
  const ask = useMutation({
    mutationFn: () => api('/delegations/request', { method: 'POST', body: { note: askNote.trim() } }),
    onSuccess: () => { setAsking(false); setAskNote(''); toast('success', t('granular.requested')); },
    onError: (e) => toast('error', apiError(e)),
  });
  const [form, setForm] = useState({ delegatorId: '', delegateId: '', startsAt: '', endsAt: '' });

  const create = useMutation({
    mutationFn: () =>
      api('/delegations', {
        method: 'POST',
        body: {
          delegateId: form.delegateId,
          startsAt: new Date(form.startsAt).toISOString(),
          endsAt: new Date(form.endsAt).toISOString(),
          ...(form.delegatorId ? { delegatorId: form.delegatorId } : {}),
        },
      }),
    onSuccess: async () => { setCreating(false); setForm({ delegatorId: '', delegateId: '', startsAt: '', endsAt: '' }); toast('success', t('settings.saved')); await queryClient.invalidateQueries({ queryKey: ['delegations'] }); },
    onError: (e) => toast('error', apiError(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/delegations/${id}`, { method: 'DELETE' }),
    onSuccess: async () => { toast('success', t('settings.saved')); await queryClient.invalidateQueries({ queryKey: ['delegations'] }); },
    onError: (e) => toast('error', apiError(e)),
  });

  if (delegations.isLoading || contacts.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (delegations.isError) return <QueryError onRetry={() => { void delegations.refetch(); }} />;

  const now = Date.now();
  const columns: Column<Delegation>[] = [
    { key: 'delegator', header: t('delegation.delegator'), render: (d) => d.delegatorName },
    { key: 'delegate', header: t('delegation.delegate'), render: (d) => d.delegateName },
    {
      key: 'window',
      header: t('delegation.window'),
      // A window reads from its start to its end, in the reader's own direction: in Arabic the start sits
      // on the right and the arrow points left, which is the way that reader's eye travels.
      render: (d) => <DirectionalPair from={<DateText value={d.startsAt} withTime />} to={<DateText value={d.endsAt} withTime />} />,
    },
    {
      key: 'state',
      header: t('common.status'),
      render: (d) => {
        const active = Date.parse(d.startsAt) <= now && now < Date.parse(d.endsAt);
        return <Badge tone={active ? 'success' : 'neutral'}>{active ? t('common.active') : t('delegation.inactive')}</Badge>;
      },
    },
    {
      key: 'act',
      header: '',
      render: (d) =>
        d.delegatorId === profile?.id || canManageOthers ? (
          <Button size="sm" variant="danger" onClick={() => remove.mutate(d.id)}>{t('common.delete')}</Button>
        ) : null,
    },
  ];

  // The reasons beside the disabled button, for the same reason the document-type editor carries them: a
  // button that refuses without saying why cannot be asked.
  const reasons: string[] = [];
  if (!form.delegateId) reasons.push(t('delegation.reason.delegate'));
  if (!form.startsAt) reasons.push(t('delegation.reason.start'));
  if (!form.endsAt) reasons.push(t('delegation.reason.end'));
  if (form.startsAt && form.endsAt && Date.parse(form.endsAt) <= Date.parse(form.startsAt)) reasons.push(t('delegation.reason.order'));
  const valid = reasons.length === 0;

  return (
    <>
      <PageHeader
        title={t('delegation.title')}
        subtitle={t('delegation.subtitle')}
        actions={
          <span style={{ display: 'flex', gap: 'var(--space-2)' }}>
            {can('delegations.selfRequest') && !canManageOthers && <Button variant="secondary" onClick={() => setAsking(true)}>{t('granular.requestDelegation')}</Button>}
            {canManageOthers && <Button onClick={() => setCreating(true)}>{t('delegation.new')}</Button>}
          </span>
        }
      />
      <Card>
        {(delegations.data?.items ?? []).length === 0 ? <EmptyState title={t('delegation.empty')} /> : <Table columns={columns} rows={delegations.data?.items ?? []} rowKey={(d) => d.id} />}
      </Card>

      {asking && (
        <Dialog title={t('granular.requestDelegation')} onClose={() => setAsking(false)} actions={<><Button variant="ghost" onClick={() => setAsking(false)}>{t('common.cancel')}</Button><Button disabled={askNote.trim().length < 2} loading={ask.isPending} onClick={() => ask.mutate()}>{t('granular.send')}</Button></>}>
          <p>{t('granular.requestDelegationBody')}</p>
          <Textarea label={t('granular.note')} value={askNote} onChange={(e) => setAskNote(e.target.value)} maxLength={1000} />
        </Dialog>
      )}
      {creating && (
        <Dialog
          title={t('delegation.new')}
          onClose={() => setCreating(false)}
          actions={
            <>
              <Button variant="ghost" onClick={() => setCreating(false)}>{t('common.cancel')}</Button>
              <Button disabled={!valid} loading={create.isPending} onClick={() => create.mutate()}>{t('delegation.create')}</Button>
            </>
          }
        >
          <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
            {!valid && (
              <p className="field__hint" role="status" data-save-reasons="true">
                {t('delegation.reason.title')}: {reasons.join(' · ')}
              </p>
            )}
            {canManageOthers && (
              <Select label={t('delegation.delegator')} value={form.delegatorId} onChange={(e) => setForm({ ...form, delegatorId: e.target.value })}>
                <option value="">{t('delegation.myself', { name: profile?.fullName ?? '' })}</option>
                {(users.data?.items ?? []).filter((u) => u.id !== profile?.id).map((u) => (
                  <option key={u.id} value={u.id}>{u.fullName}</option>
                ))}
              </Select>
            )}
            <Select label={t('delegation.delegate')} value={form.delegateId} onChange={(e) => setForm({ ...form, delegateId: e.target.value })} required>
              <option value="">{t('delegation.chooseDelegate')}</option>
              {(contacts.data?.items ?? []).filter((c) => c.id !== (form.delegatorId || profile?.id)).map((c) => (
                <option key={c.id} value={c.id}>{c.full_name}</option>
              ))}
            </Select>
            <DateTimeField label={t('delegation.startsAt')} value={form.startsAt} onChange={(iso) => setForm({ ...form, startsAt: iso })} />
            <DateTimeField label={t('delegation.endsAt')} value={form.endsAt} onChange={(iso) => setForm({ ...form, endsAt: iso })} />
          </div>
        </Dialog>
      )}
    </>
  );
}
