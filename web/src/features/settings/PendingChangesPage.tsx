import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Button, EmptyState, QueryError, SkeletonRows, useToast,
} from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import { PendingChangeCard } from './PendingChangeCard';
import {
  PendingChangeDecisionDialog, type PendingDecision,
} from './PendingChangeDecisionDialog';
import { pendingChangesApi, type PendingChange } from './pendingChangeDto';
import { PENDING_CHANGES_KEY } from './usePendingChanges';
import './PendingChangesPage.css';

type QueueTab = 'toCheck' | 'mine';

/** The two queues: proposals waiting for this checker, and the maker's own. */
function PendingQueueTabs({ tab, pending, onTab }: {
  tab: QueueTab;
  pending: number | null;
  onTab: (tab: QueueTab) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="pending-queue__tabs" role="tablist" aria-label={t('pendingChanges.title')}>
      <Button
        variant={tab === 'toCheck' ? 'primary' : 'secondary'}
        size="sm"
        onClick={() => onTab('toCheck')}
      >
        {t('pendingChanges.toCheck')}
        {pending !== null && tab === 'toCheck' ? ` (${pending})` : ''}
      </Button>
      <Button
        variant={tab === 'mine' ? 'primary' : 'secondary'}
        size="sm"
        onClick={() => onTab('mine')}
      >
        {t('pendingChanges.mine')}
      </Button>
    </div>
  );
}

/**
 * The checker inbox. A privilege change that widens access waits here; the
 * maker sees their own proposals and may withdraw them, a checker who neither
 * made nor gains from a change approves or rejects it with a reason.
 */
export function PendingChangesPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  // One queue DTO: which tab is showing and which decision, if any, is open.
  const [queueState, setQueueState] = useState<{
    tab: QueueTab;
    deciding: { change: PendingChange; decision: PendingDecision } | null;
  }>({ tab: 'toCheck', deciding: null });
  const { tab, deciding } = queueState;
  const setTab = (next: QueueTab) => setQueueState((prev) => ({ ...prev, tab: next }));
  const setDeciding = (next: { change: PendingChange; decision: PendingDecision } | null) =>
    setQueueState((prev) => ({ ...prev, deciding: next }));

  const queue = useQuery({
    queryKey: [...PENDING_CHANGES_KEY, tab],
    queryFn: () => pendingChangesApi.list(tab === 'mine'),
  });

  const decide = useMutation({
    mutationFn: (note: string) =>
      pendingChangesApi.decide(deciding!.change.id, deciding!.decision, note),
    onSuccess: async () => {
      const done = deciding!.decision;
      setDeciding(null);
      toast('success', t(`pendingChanges.${done === 'approve' ? 'approved' : done === 'reject' ? 'rejected' : 'cancelled'}`));
      await queryClient.invalidateQueries({ queryKey: PENDING_CHANGES_KEY });
      await queryClient.invalidateQueries();
    },
    onError: (error) => toast('error', apiError(error)),
  });

  return (
    <>
      <PageHeader title={t('pendingChanges.title')} subtitle={t('pendingChanges.subtitle')} />
      <div className="pending-queue">
        <PendingQueueTabs tab={tab} pending={queue.data?.pending ?? null} onTab={setTab} />
        {queue.isLoading ? <SkeletonRows label={t('common.loading')} /> : null}
        {queue.isError ? (
          <QueryError onRetry={() => { void queue.refetch(); }} />
        ) : null}
        {queue.data && queue.data.items.length === 0 ? (
          <EmptyState title={t('pendingChanges.empty')} body={t('pendingChanges.emptyHint')} />
        ) : null}
        {queue.data?.items.map((change) => (
          <PendingChangeCard
            key={change.id}
            change={change}
            mine={change.makerId === profile?.id}
            busy={decide.isPending}
            onDecide={(item, decision) => setDeciding({ change: item, decision })}
          />
        ))}
      </div>
      {deciding ? (
        <PendingChangeDecisionDialog
          change={deciding.change}
          decision={deciding.decision}
          busy={decide.isPending}
          onClose={() => { if (!decide.isPending) setDeciding(null); }}
          onConfirm={(note) => decide.mutate(note)}
        />
      ) : null}
    </>
  );
}
