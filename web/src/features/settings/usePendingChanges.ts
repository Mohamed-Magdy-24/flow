import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { useAuth } from '../../shared/auth/AuthContext';
import { canCheckPendingChanges, pendingChangesApi, pendingOutcome } from './pendingChangeDto';

export const PENDING_CHANGES_KEY = ['privilege-changes'] as const;

/** How many privilege changes wait for this checker; the badge number. */
export function usePendingChangesCount(): number {
  const { can } = useAuth();
  const queue = useQuery({
    queryKey: [...PENDING_CHANGES_KEY, 'badge'],
    queryFn: () => pendingChangesApi.list(false),
    enabled: canCheckPendingChanges(can),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
  return queue.data?.pending ?? 0;
}

/**
 * After a write on a privilege surface: when the server held it for a checker
 * (202), say so plainly instead of claiming it saved, and refresh the queue.
 * Returns true when the write is pending, so the caller skips its saved toast.
 */
export function usePendingOutcomeNotice(): (result: unknown) => Promise<boolean> {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  return async (result: unknown) => {
    if (!pendingOutcome(result)) return false;
    toast('success', t('pendingChanges.submitted'));
    await queryClient.invalidateQueries({ queryKey: PENDING_CHANGES_KEY });
    return true;
  };
}
