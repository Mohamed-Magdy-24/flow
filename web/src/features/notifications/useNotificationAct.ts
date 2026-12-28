import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import type { NotificationItem } from '../../shared/api/types';
import { useApiError } from '../../shared/hooks/useApiError';
import { useViewModelState } from '../../shared/hooks/useViewModelState';

export interface NotificationActState {
  item: NotificationItem | null;
  action: 'approve' | 'return';
  comment: string;
}

/**
 * Approve / return from the notification itself (#36): same lifecycle and
 * authority checks as the paper screen, decided at the version listed.
 */
export function useNotificationAct(refresh: () => Promise<unknown>) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const { state: acting, patch: patchActing } = useViewModelState<NotificationActState>(
    { item: null, action: 'approve', comment: '' },
  );
  const act = useMutation({
    mutationFn: () => queries.notificationAct(acting.item!.id, {
      action: acting.action, version: acting.item!.documentVersion, ...(acting.action === 'return' ? { comment: acting.comment.trim() } : {}),
    }),
    onSuccess: () => {
      toast('success', t(acting.action === 'approve' ? 'notifications.actedApprove' : 'notifications.actedReturn'));
      patchActing({ item: null, comment: '' });
      void refresh();
      void queryClient.invalidateQueries({ predicate: (q) => ['documents', 'inbox', 'pipeline'].includes(String(q.queryKey[0])) });
    },
    onError: (e) => { toast('error', apiError(e)); void refresh(); },
  });
  return { acting, patchActing, act };
}
