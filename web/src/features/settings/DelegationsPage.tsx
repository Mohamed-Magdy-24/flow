import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { Button, QueryError, SkeletonRows, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../shared/hooks/useApiError';
import { DelegationDialogs, DelegationsTable, type DelegationForm } from './DelegationsPageParts';

interface DelegationsView { creating: boolean; asking: boolean; askNote: string; form: DelegationForm }


/** What a delegation still needs before it can be created, in the reader's words. */
function missingFor(form: DelegationsView['form'], t: (key: string) => string): string[] {
  const reasons: string[] = [];
  if (!form.delegateId) reasons.push(t('delegation.reason.delegate'));
  if (!form.startsAt) reasons.push(t('delegation.reason.start'));
  if (!form.endsAt) reasons.push(t('delegation.reason.end'));
  if (form.startsAt && form.endsAt && Date.parse(form.endsAt) <= Date.parse(form.startsAt)) reasons.push(t('delegation.reason.order'));
  return reasons;
}

export function DelegationsPage() {
  const { t } = useTranslation();
  const { profile, can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const canManageOthers = can('manageDelegations');
  const delegations = useQuery({ queryKey: ['delegations'], queryFn: queries.delegations, enabled: canManageOthers });
  const contacts = useQuery({ queryKey: ['dm-contacts'], queryFn: queries.dmContacts, enabled: canManageOthers });
  const users = useQuery({ queryKey: ['users'], queryFn: queries.users, enabled: canManageOthers });
  const { state, setter } = useViewModelState<DelegationsView>(() => ({
    creating: false, asking: false, askNote: '',
    form: { delegatorId: '', delegateId: '', startsAt: '', endsAt: '' },
  }));
  const { creating, asking, askNote, form } = state;
  const setCreating = setter('creating'); const setAsking = setter('asking');
  const setAskNote = setter('askNote'); const setForm = setter('form');
  const ask = useMutation({
    mutationFn: () => queries.requestDelegation(askNote.trim()),
    onSuccess: () => { setAsking(false); setAskNote(''); toast('success', t('granular.requested')); },
    onError: (error) => toast('error', apiError(error)),
  });
  const create = useMutation({
    mutationFn: () => queries.createDelegation({ delegateId: form.delegateId, startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString(), ...(form.delegatorId ? { delegatorId: form.delegatorId } : {}) }),
    onSuccess: async () => {
      setCreating(false);
      setForm({ delegatorId: '', delegateId: '', startsAt: '', endsAt: '' });
      toast('success', t('settings.saved'));
      await queryClient.invalidateQueries({ queryKey: ['delegations'] });
    },
    onError: (error) => toast('error', apiError(error)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => queries.deleteDelegation(id),
    onSuccess: async () => { toast('success', t('settings.saved')); await queryClient.invalidateQueries({ queryKey: ['delegations'] }); },
    onError: (error) => toast('error', apiError(error)),
  });
  if (delegations.isLoading || contacts.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (delegations.isError) return <QueryError onRetry={() => { void delegations.refetch(); }} />;
  const reasons = missingFor(form, t);
  const valid = reasons.length === 0;
  const pageTitle = t('delegation.title');

  return (
    <>
      <PageHeader title={pageTitle} subtitle={t('delegation.subtitle')} actions={<span style={{ display: 'flex', gap: 'var(--space-2)' }}>
        {can('delegations.selfRequest') && !canManageOthers && <Button variant="secondary" onClick={() => setAsking(true)}>{t('granular.requestDelegation')}</Button>}
        {canManageOthers && <Button onClick={() => setCreating(true)}>{t('delegation.new')}</Button>}
      </span>} />
      <DelegationsTable items={delegations.data?.items ?? []} now={Date.now()} profileId={profile?.id} canManageOthers={canManageOthers} t={t} onRemove={(id) => remove.mutate(id)} />
      <DelegationDialogs
        asking={asking}
        creating={creating}
        askNote={askNote}
        form={form}
        reasons={reasons}
        valid={valid}
        pendingAsk={ask.isPending}
        pendingCreate={create.isPending}
        createFields={fieldErrors(create.error)}
        canManageOthers={canManageOthers}
        profileId={profile?.id}
        profileName={profile?.fullName ?? ''}
        users={users.data?.items ?? []}
        contacts={contacts.data?.items ?? []}
        t={t}
        onAskNote={setAskNote}
        onForm={setForm}
        onCloseAsk={() => setAsking(false)}
        onSendAsk={() => ask.mutate()}
        onCloseCreate={() => setCreating(false)}
        onCreate={() => create.mutate()}
      />
    </>
  );
}
