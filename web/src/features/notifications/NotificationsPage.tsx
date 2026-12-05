import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, Pager, SkeletonRows } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import { formatDateTime } from '../../shared/format';

export function NotificationsPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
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
        actions={data && data.unread > 0 ? <Button variant="secondary" loading={readAll.isPending} onClick={() => readAll.mutate()}>{t('notifications.markAll')}</Button> : undefined}
      />
      <Card flush>
        {query.isLoading ? (
          <SkeletonRows label={t('common.loading')} />
        ) : query.isError || !data ? (
          <EmptyState tone="error" title={t('errors.unknown')} />
        ) : data.items.length === 0 ? (
          <EmptyState title={t('notifications.empty')} />
        ) : (
          <>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {data.items.map((n) => (
                <li key={n.id} style={{ borderBlockEnd: '1px solid var(--color-border)' }}>
                  <button
                    type="button"
                    className="btn btn--ghost"
                    style={{ width: '100%', height: 'auto', padding: 'var(--space-4)', justifyContent: 'space-between', textAlign: 'start' }}
                    onClick={() => {
                      if (!n.readAt) readOne.mutate(n.id);
                      if (n.event === 'dm_message' && n.payload.conversationId) navigate(`/inbox?c=${String(n.payload.conversationId)}`);
                      else if (n.documentId) navigate(`/documents/${n.documentId}`);
                    }}
                  >
                    <span>
                      {t(`notifications.events.${n.event}`, {
                        type: t(`docTypes.${n.payload.typeCode ?? ''}`, { defaultValue: n.payload.typeCode ?? '' }),
                        sender: String(n.payload.senderName ?? ''),
                        types: ((n.payload.typeCodes as string[] | undefined) ?? []).map((c) => t(`docTypes.${c}`, { defaultValue: c })).join(', '),
                        excerpt: String(n.payload.excerpt ?? ''),
                        hours: String(n.payload.hours ?? ''),
                        step: String(n.payload.step ?? ''),
                        note: String(n.payload.note ?? ''),
                      })}
                      <span style={{ display: 'block', fontSize: 'var(--text-xs)', color: 'var(--color-text-subtle)' }}>{formatDateTime(n.createdAt, i18n.language)}</span>
                    </span>
                    {!n.readAt && <Badge tone="info">{t('home.open')}</Badge>}
                  </button>
                </li>
              ))}
            </ul>
            {data.total > data.pageSize && (
              <Pager
                page={data.page}
                pageSize={data.pageSize}
                total={data.total}
                summary={t('common.pageSummary', { from: (data.page - 1) * data.pageSize + 1, to: Math.min(data.total, data.page * data.pageSize), total: data.total })}
                previousLabel={t('common.previous')}
                nextLabel={t('common.next')}
                onPage={(p) => setParams(new URLSearchParams({ page: String(p) }))}
              />
            )}
          </>
        )}
      </Card>
    </>
  );
}
