import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Badge, Card, QueryError, SkeletonRows, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import { useApiError } from '../../shared/hooks/useApiError';
import { WebPushCard } from './WebPushCard';
import { QuietHoursCard } from './QuietHoursCard';
import './NotificationPrefsPage.css';

const EVENTS = [
  'awaiting_action',
  'approved',
  'at_purchasing',
  'returned',
  'return_to_relay',
  'paid',
  'purchased',
  'cancelled',
  'chat_message',
  'chat_mention',
  'dm_message',
  'delegation_started',
  'access_granted',
  'access_request_submitted',
  'access_request_approved',
  'access_request_rejected',
  'step_reminder',
  'step_escalated',
  'draft_created_for_you',
  'document_forwarded',
  'document_reassigned',
  'break_glass',
  'announcement',
  'delegation_requested',
  'paper_transferred',
  'document_created',
  'cycle_created',
  'resubmit_due_soon',
  'resubmit_overdue',
  'paper_spawned',
  'automation_notify',
  'automation_run_failed',
  'followed_paper_update',
  'recurring_paper_created',
  'privilege_change_submitted',
  'privilege_change_approved',
  'privilege_change_rejected',
  'privilege_change_cancelled',
  'privilege_change_conflict',
];

export function NotificationPrefsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const prefs = useQuery({ queryKey: ['notification-prefs'], queryFn: queries.notificationPrefs });

  const toggle = useMutation({
    mutationFn: ({ event, muted }: { event: string; muted: boolean }) => queries.setNotificationPref(event, muted),
    onMutate: async ({ event, muted }) => {
      await queryClient.cancelQueries({ queryKey: ['notification-prefs'] });
      const prev = queryClient.getQueryData<{ muted: string[] }>(['notification-prefs']);
      queryClient.setQueryData(['notification-prefs'], {
        muted: muted ? [...(prev?.muted ?? []), event] : (prev?.muted ?? []).filter((e) => e !== event),
      });
      return { prev };
    },
    onError: (e, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['notification-prefs'], ctx.prev);
      toast('error', apiError(e));
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['notification-prefs'] }),
  });

  const muted = new Set(prefs.data?.muted ?? []);
  return (
    <>
      <PageHeader title={t('notifprefs.title')} subtitle={t('notifprefs.subtitle')} />
      <WebPushCard />
      <QuietHoursCard />
      <Card>
        {prefs.isLoading ? (
          <SkeletonRows label={t('common.loading')} />
        ) : prefs.isError ? (
          <QueryError onRetry={() => { void prefs.refetch(); }} />
        ) : (
          <ul className="notifprefs">
            {EVENTS.map((event) => {
              const isMuted = muted.has(event);
              return (
                <li key={event} className="notifprefs__row">
                  <label className="notifprefs__label">
                    <input
                      type="checkbox"
                      checked={!isMuted}
                      onChange={(e) => toggle.mutate({ event, muted: !e.target.checked })}
                    />
                    <span>{t(`notifprefs.event.${event}`)}</span>
                  </label>
                  <Badge tone={isMuted ? 'neutral' : 'success'}>{isMuted ? t('notifprefs.off') : t('notifprefs.on')}</Badge>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
