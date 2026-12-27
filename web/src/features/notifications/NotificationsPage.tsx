import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Card, EmptyState, QueryError, SkeletonRows, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import type { NotificationItem } from '../../shared/api/types';
import { DateText } from '../../shared/DateText';
import { AnnouncementDialog, NotificationList } from './NotificationsContent';

/**
 * What a notice says, in words a person can read. A notice whose type has a sentence gets it; an
 * automation's own notice carries the words the workflow wrote, in the reader's language; and a type
 * nobody has written a sentence for still says what happened and to which paper rather than showing
 * a key or an empty card.
 */
function noticeBody(n: NotificationItem, t: TFunction, lang: string): ReactNode {
  const payload = (n.payload ?? {}) as {[key: string]: unknown};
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
      {announcing && <AnnouncementDialog
        value={ann}
        sites={profile?.sites ?? []}
        canChooseAll={can('visibility.otherFactories')}
        pending={announce.isPending}
        t={t}
        language={i18n.language}
        onChange={setAnn}
        onClose={() => setAnnouncing(false)}
        onSend={() => announce.mutate()}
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
            renderBody={(item) => noticeBody(item, t, i18n.language)}
            onOpen={(item) => {
              if (!item.readAt) readOne.mutate(item.id);
              if (item.event === 'dm_message' && item.payload.conversationId) navigate(`/inbox?c=${String(item.payload.conversationId)}`);
              else if (item.event === 'cycle_created') navigate('/settings/document-types');
              else if (item.documentId) navigate(`/documents/${item.documentId}`);
            }}
            onPage={(page) => setParams(new URLSearchParams({ page: String(page) }))}
          />
        )}
      </Card>
    </>
  );
}
