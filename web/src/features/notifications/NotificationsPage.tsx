import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Card, EmptyState, QueryError, SkeletonRows, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import { AnnouncementDialog, NotificationList } from './NotificationsContent';
import { notificationDestination } from './notificationDto';

interface AnnounceState { open: boolean; siteId: string; title: string; body: string }
const closedAnnounce: AnnounceState = { open: false, siteId: '', title: '', body: '' };

export function NotificationsPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { can, profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const [announce, setAnnounce] = useState<AnnounceState>(closedAnnounce);
  const patchAnnounce = (part: Partial<AnnounceState>) => setAnnounce((prev) => ({ ...prev, ...part }));
  const sendAnnounce = useMutation({
    mutationFn: () => api<{ sent: number }>('/announce', { method: 'POST', body: { title: announce.title.trim(), body: announce.body.trim(), ...(announce.siteId ? { siteId: announce.siteId } : {}) } }),
    onSuccess: (r) => { setAnnounce(closedAnnounce); toast('success', t('granular.announced', { count: r.sent })); },
    onError: (e) => toast('error', apiError(e)),
  });
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const query = useQuery({ queryKey: ['notifications', params.toString()], queryFn: () => queries.notifications(params) });
  const refresh = () => queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('notif') });
  const readAll = useMutation({ mutationFn: () => api('/notifications/read-all', { method: 'POST' }), onSuccess: refresh });
  const readOne = useMutation({ mutationFn: (id: string) => api(`/notifications/${id}/read`, { method: 'POST' }), onSuccess: refresh });

  const data = query.data;
  return (
    <>
      <PageHeader
        title={t('notifications.title')}
        actions={
          <span style={{ display: 'flex', gap: 'var(--space-2)' }}>
            {can('communication.announce') && <Button onClick={() => patchAnnounce({ open: true })}>{t('granular.announce')}</Button>}
            {data && data.unread > 0 ? <Button variant="secondary" loading={readAll.isPending} onClick={() => readAll.mutate()}>{t('notifications.markAll')}</Button> : null}
          </span>
        }
      />
      {announce.open && <AnnouncementDialog
        value={announce}
        sites={profile?.sites ?? []}
        canChooseAll={can('visibility.otherFactories')}
        pending={sendAnnounce.isPending}
        t={t}
        language={i18n.language}
        onChange={(value) => patchAnnounce(value)}
        onClose={() => patchAnnounce({ open: false })}
        onSend={() => sendAnnounce.mutate()}
      />}
      <Card flush>
        {query.isLoading ? (
          <SkeletonRows label={t('common.loading')} />
        ) : query.isError || !data ? (
          <QueryError onRetry={() => void query.refetch()} />
        ) : data.items.length === 0 ? (
          <EmptyState title={t('notifications.empty')} />
        ) : (
          <NotificationList
            items={data.items}
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            t={t}
            onOpen={(item) => {
              if (!item.readAt) readOne.mutate(item.id);
              const destination = notificationDestination(item);
              if (destination) navigate(destination);
            }}
            onPage={(page) => setParams(new URLSearchParams({ page: String(page) }))}
          />
        )}
      </Card>
    </>
  );
}
