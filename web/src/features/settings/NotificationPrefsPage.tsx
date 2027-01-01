import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Badge, Card, QueryError, SkeletonRows, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import { useApiError } from '../../shared/hooks/useApiError';
import { WebPushCard } from './WebPushCard';
import { QuietHoursCard } from './QuietHoursCard';
import './NotificationPrefsPage.css';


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

  // The events come from the server with the mutes, so a new event appears here the day it exists.
  const events = prefs.data?.events ?? [];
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
            {events.map((event) => {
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
