import { useQuery } from '@tanstack/react-query';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { Button, QueryError, SkeletonRows } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { useFieldErrors } from '../../shared/hooks/useApiError';
import { DelegationDialogs, DelegationsTable, type DelegationForm } from './DelegationsPageParts';
import { useDelegationWrites } from './useDelegationWrites';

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
  const fieldErrors = useFieldErrors();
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
  const { ask, create, answer, remove } = useDelegationWrites({ askNote, form, setAsking, setAskNote, setCreating, setForm });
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
      <DelegationsTable items={delegations.data?.items ?? []} now={Date.now()} profileId={profile?.id} canManageOthers={canManageOthers} t={t} onRemove={(id) => remove.mutate(id)} onAnswer={(id, accept) => answer.mutate({ id, accept })} />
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
