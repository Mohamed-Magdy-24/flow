import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import { AnnouncementDialog } from './NotificationsContent';
import { NotificationActDialog } from './NotificationActDialog';
import { NotificationsHeaderActions } from './NotificationsHeaderActions';
import { NotificationsInboxCard } from './NotificationsInboxCard';
import { useNotificationAct } from './useNotificationAct';

interface AnnounceState { open: boolean; siteId: string; departmentId: string; title: string; body: string }
const closedAnnounce: AnnounceState = { open: false, siteId: '', departmentId: '', title: '', body: '' };

export function NotificationsPage() {
  const { t, i18n } = useTranslation();
  const { can, profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const { state: announce, patch: patchAnnounce } = useViewModelState<AnnounceState>(closedAnnounce);
  const sendAnnounce = useMutation({
    mutationFn: () => queries.announce({
      title: announce.title.trim(), body: announce.body.trim(),
      ...(announce.siteId ? { siteIds: [announce.siteId] } : {}),
      ...(announce.departmentId ? { departmentIds: [announce.departmentId] } : {}),
    }),
    onSuccess: (r) => { patchAnnounce(closedAnnounce); toast('success', t('granular.announced', { count: r.sent })); },
    onError: (e) => toast('error', apiError(e)),
  });
  const departments = useQuery({ queryKey: ['departments'], queryFn: queries.departments, enabled: announce.open && can('communication.announce') });
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  // A notification button whose paper path was not trusted lands here with
  // its intent (#36); the rows below carry the same Approve/Return, so the
  // parameter has done its job and must not ride into the list query.
  useEffect(() => {
    if (!params.has('notifyAction')) return;
    const next = new URLSearchParams(params);
    next.delete('notifyAction');
    setParams(next, { replace: true });
  }, [params, setParams]);
  const query = useQuery({ queryKey: ['notifications', params.toString()], queryFn: () => queries.notifications(params) });
  const refresh = () => queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('notif') });
  const readAll = useMutation({ mutationFn: () => queries.notificationsReadAll(), onSuccess: refresh });
  const readOne = useMutation({ mutationFn: (id: string) => queries.notificationRead(id), onSuccess: refresh });
  const { acting, patchActing, act } = useNotificationAct(refresh);

  const data = query.data;
  return (
    <>
      <PageHeader
        title={t('notifications.title')}
        actions={
          <NotificationsHeaderActions
            canAnnounce={can('communication.announce')}
            showMarkAll={Boolean(data && (data.unread > 0 || readAll.isSuccess))}
            allRead={readAll.isSuccess && data?.unread === 0}
            markAllPending={readAll.isPending}
            onAnnounce={() => patchAnnounce({ open: true })}
            onMarkAll={() => readAll.mutate()}
          />
        }
      />
      {announce.open && <AnnouncementDialog
        value={announce}
        sites={profile?.sites ?? []}
        departments={departments.data?.items ?? []}
        canChooseAll={can('visibility.otherFactories')}
        pending={sendAnnounce.isPending}
        t={t}
        language={i18n.language}
        onChange={(value) => patchAnnounce(value)}
        onClose={() => patchAnnounce({ open: false })}
        onSend={() => sendAnnounce.mutate()}
      />}
      <NotificationsInboxCard
        loading={query.isLoading} failed={query.isError || !data} inbox={data}
        actingId={act.isPending ? acting.item?.id ?? null : null}
        onRetry={() => void query.refetch()} onRead={(id) => readOne.mutate(id)}
        onPage={(page) => setParams(new URLSearchParams({ page: String(page) }))}
        onAct={(item, action) => patchActing({ item, action, comment: '' })}
      />
      {acting.item && (
        <NotificationActDialog
          action={acting.action}
          comment={acting.comment}
          pending={act.isPending}
          canConfirm={acting.action !== 'return' || acting.comment.trim().length >= 3}
          onCommentChange={(comment) => patchActing({ comment })}
          onClose={() => patchActing({ item: null, comment: '' })}
          onConfirm={() => act.mutate()}
        />
      )}
    </>
  );
}
