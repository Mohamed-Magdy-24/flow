import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Badge, Button, Card, Dialog, EmptyState, Input, Pager, Select, SkeletonRows, Textarea, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import { DateText } from '../../shared/DateText';

export function NotificationsPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { can, profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const [announcing, setAnnouncing] = useState(false);
  const [ann, setAnn] = useState({ siteId: '', title: '', body: '' });
  const announce = useMutation({
    mutationFn: () => api<{ sent: number }>('/announce', { method: 'POST', body: { title: ann.title.trim(), body: ann.body.trim(), ...(ann.siteId ? { siteId: ann.siteId } : {}) } }),
    onSuccess: (r) => { setAnnouncing(false); setAnn({ siteId: '', title: '', body: '' }); toast('success', t('granular.announced', { count: r.sent })); },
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
            {can('communication.announce') && <Button onClick={() => setAnnouncing(true)}>{t('granular.announce')}</Button>}
            {data && data.unread > 0 ? <Button variant="secondary" loading={readAll.isPending} onClick={() => readAll.mutate()}>{t('notifications.markAll')}</Button> : null}
          </span>
        }
      />
      {announcing && (
        <Dialog title={t('granular.announceTitle')} onClose={() => setAnnouncing(false)} actions={<><Button variant="ghost" onClick={() => setAnnouncing(false)}>{t('common.cancel')}</Button><Button disabled={ann.title.trim().length < 2 || ann.body.trim().length < 2} loading={announce.isPending} onClick={() => announce.mutate()}>{t('granular.send')}</Button></>}>
          <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
            <Select label={t('granular.audience')} value={ann.siteId} onChange={(e) => setAnn({ ...ann, siteId: e.target.value })}>
              {can('visibility.otherFactories') && <option value="">{t('granular.allCompany')}</option>}
              {(profile?.sites ?? []).map((s) => <option key={s.id} value={s.id}>{i18n.language === 'ar' ? s.nameAr : s.nameEn}</option>)}
            </Select>
            <Input label={t('granular.announceSubject')} value={ann.title} onChange={(e) => setAnn({ ...ann, title: e.target.value })} maxLength={120} />
            <Textarea label={t('granular.note')} value={ann.body} onChange={(e) => setAnn({ ...ann, body: e.target.value })} maxLength={2000} />
          </div>
        </Dialog>
      )}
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
                      else if (n.event === 'cycle_created') navigate('/settings/document-types');
                      else if (n.documentId) navigate(`/documents/${n.documentId}`);
                    }}
                  >
                    <span>
                      <Trans
                        i18nKey={`notifications.events.${n.event}`}
                        values={{
                          type: t(`docTypes.${n.payload.typeCode ?? ''}`, { defaultValue: n.payload.typeCode ?? '' }),
                          sender: String(n.payload.senderName ?? ''),
                          types: ((n.payload.typeCodes as string[] | undefined) ?? []).map((c) => t(`docTypes.${c}`, { defaultValue: c })).join(', '),
                          excerpt: String(n.payload.excerpt ?? ''),
                          hours: String(n.payload.hours ?? ''),
                          step: String(n.payload.step ?? ''),
                          note: String(n.payload.note ?? ''),
                          title: String(n.payload.title ?? ''),
                          from: String(n.payload.from ?? ''),
                          reason: String(n.payload.reason ?? ''),
                          name: String(n.payload.name ?? ''),
                          code: String(n.payload.code ?? ''),
                          number: String(n.payload.number ?? ''),
                          steps: String(n.payload.steps ?? ''),
                        }}
                        // The due date is a run of its own, not a string inside the sentence.
                        components={{ date: n.payload.dueAt ? <DateText value={String(n.payload.dueAt)} withTime /> : <span /> }}
                      />
                      <span style={{ display: 'block', fontSize: 'var(--text-xs)', color: 'var(--color-text-subtle)' }}><DateText value={n.createdAt} withTime /></span>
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
