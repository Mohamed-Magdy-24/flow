import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Badge, Button, Card, Dialog, EmptyState, Input, Pager, QueryError, Select, SkeletonRows, Textarea, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import type { NotificationItem } from '../../shared/api/types';
import { DateText } from '../../shared/DateText';

/**
 * What a notice says, in words a person can read. A notice whose type has a sentence gets it; an
 * automation's own notice carries the words the workflow wrote, in the reader's language; and a type
 * nobody has written a sentence for still says what happened and to which paper rather than showing
 * a key or an empty card.
 */
function noticeBody(n: NotificationItem, t: TFunction, lang: string): ReactNode {
  const payload = (n.payload ?? {}) as Record<string, unknown>;
  const key = `notifications.events.${n.event}`;
  const type = t(`docTypes.${String(payload.typeCode ?? '')}`, { defaultValue: String(payload.typeCode ?? '') });
  const number = String(payload.number ?? payload.paperNumber ?? '');
  if (n.event === 'automation_notify') {
    // The automation wrote its own subject and body in both languages; those are the words to show.
    const subject = String((lang === 'ar' ? payload.subjectAr : payload.subjectEn) ?? payload.subjectEn ?? payload.subjectAr ?? '');
    const body = String((lang === 'ar' ? payload.bodyAr : payload.bodyEn) ?? payload.bodyEn ?? payload.bodyAr ?? '');
    if (subject || body) return <>{[subject, body].filter(Boolean).join(' — ')}</>;
  }
  if (n.event === 'automation_run_failed') {
    // The notice carries the reason and the paper, and said neither: a person was told only that
    // something stopped, while the sentence explaining it and the number of the paper sat unread in
    // the payload.
    const workflow = String((lang === 'ar' ? payload.workflowNameAr : payload.workflowNameEn) ?? payload.workflowNameEn ?? payload.workflowNameAr ?? '');
    const paper = String(payload.paperNumber ?? payload.number ?? '');
    const reasonCode = String(payload.reasonCode ?? payload.reason ?? '');
    const reason = reasonCode ? t(`errors.detail.${reasonCode}`, { defaultValue: '' }) : '';
    const head = paper
      ? t('notifications.events.automation_run_failed_paper', { workflow, number: paper })
      : t('notifications.events.automation_run_failed', { workflow });
    return <>{reason ? `${head}: ${reason}` : head}</>;
  }
  if (t(key, { defaultValue: '' }) !== '') {
    return (
      <Trans
        i18nKey={key}
        values={{
          type,
          sender: String(payload.senderName ?? ''),
          types: ((payload.typeCodes as string[] | undefined) ?? []).map((c) => t(`docTypes.${c}`, { defaultValue: c })).join(', '),
          excerpt: String(payload.excerpt ?? ''),
          hours: String(payload.hours ?? ''),
          step: String(payload.step ?? ''),
          note: String(payload.note ?? ''),
          title: String(payload.title ?? ''),
          from: String(payload.from ?? ''),
          reason: String(payload.reason ?? ''),
          name: String(payload.name ?? ''),
          code: String(payload.code ?? ''),
          number,
          steps: String(payload.steps ?? ''),
          parentNumber: String(payload.parentNumber ?? ''),
        }}
        components={{ date: payload.dueAt ? <DateText value={String(payload.dueAt)} withTime /> : <span /> }}
      />
    );
  }
  // A type we have no sentence for still has to read as a sentence: name the paper where the type is a
  // document type, and say "a paper" where it is not, rather than inlining a code like chat_message.
  const typeCode = String(payload.typeCode ?? '');
  const typeName = typeCode ? t(`docTypes.${typeCode}`, { defaultValue: '' }) : '';
  return typeName ? (
    <Trans i18nKey="notifications.events.unknownEvent" values={{ type: typeName, number }} />
  ) : (
    <Trans i18nKey="notifications.events.unknownNotice" values={{ number }} />
  );
}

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
          <QueryError onRetry={() => void query.refetch()} />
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
                      {noticeBody(n, t, i18n.language)}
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
