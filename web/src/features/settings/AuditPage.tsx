import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useSearchParams } from 'react-router-dom';
import { Button, Card, EmptyState, Input, SkeletonRows, Table, Pager, type Column } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import type { AuditEntry } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { formatDateTime } from '../../shared/format';
import { DateText } from '../../shared/DateText';

const HIDDEN_KEY = /(^id$|Id$|Ids$|sha256|hash|checksum|By$)/;

function detailsOf(row: AuditEntry, t: TFunction, lang: string): string {
  const src = row.after ?? row.before;
  if (!src) return '';
  const show = (v: unknown): string => {
    if (Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? t(`audit.field.${x}`, { defaultValue: x }) : show(x))).join('، ');
    if (v && typeof v === 'object') return JSON.stringify(v);
    const text = String(v);
    if (/^\d{4}-\d{2}-\d{2}T/.test(text)) return formatDateTime(text, lang);
    return t(`status.${text}`, { defaultValue: text });
  };
  const pairs = Object.entries(src)
    .filter(([k, v]) => v !== null && !HIDDEN_KEY.test(k))
    .slice(0, 4)
    .map(([k, v]) => `${t(`audit.field.${k}`, { defaultValue: k })}: ${show(v)}`);
  const text = pairs.join(' · ');
  return text.length > 90 ? `${text.slice(0, 90)}…` : text;
}

export function AuditPage() {
  const { t, i18n } = useTranslation();
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [user, setUser] = useState(params.get('user') ?? '');
  const [document, setDocument] = useState(params.get('document') ?? '');
  const allowed = can('viewAudit');

  const query = useQuery({
    queryKey: ['audit-log', params.toString()],
    queryFn: () => queries.auditLog(params),
    enabled: allowed,
  });

  const apply = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value.trim()) next.set(key, value.trim());
    else next.delete(key);
    next.delete('page');
    setParams(next);
  };

  if (!allowed) return <EmptyState title={t('errors.forbidden', { defaultValue: 'Not allowed' })} />;

  const columns: Column<AuditEntry>[] = [
    { key: 'when', header: t('audit.colWhen'), render: (r) => <DateText value={r.at} withTime /> },
    {
      key: 'user',
      header: t('audit.colUser'),
      render: (r) => (r.actorName ? `${r.actorName} (${r.actorEmail})` : t('audit.system')),
    },
    { key: 'action', header: t('audit.colAction'), render: (r) => t(`audit.action.${r.action}`, { defaultValue: r.action }) },
    { key: 'entity', header: t('audit.colEntity'), render: (r) => t(`audit.entity.${r.entity}`, { defaultValue: r.entity }) },
    { key: 'doc', header: t('audit.colDocument'), render: (r) => r.documentNumber ?? '—' },
    { key: 'details', header: t('audit.colDetails'), render: (r) => <span title={JSON.stringify({ before: r.before, after: r.after })}>{detailsOf(r, t, i18n.language)}</span> },
  ];

  const data = query.data;
  return (
    <>
      <PageHeader title={t('audit.title')} subtitle={t('audit.subtitle')} />
      <form className="docfilters" onSubmit={(e) => e.preventDefault()}>
        <Input
          label={t('audit.userFilter')}
          aria-label={t('audit.userFilter')}
          placeholder={t('audit.userFilter')}
          value={user}
          onChange={(e) => setUser(e.target.value)}
          onBlur={() => apply('user', user)}
          onKeyDown={(e) => { if (e.key === 'Enter') apply('user', user); }}
        />
        <Input
          label={t('audit.docFilter')}
          aria-label={t('audit.docFilter')}
          placeholder={t('audit.docFilter')}
          value={document}
          onChange={(e) => setDocument(e.target.value)}
          onBlur={() => apply('document', document)}
          onKeyDown={(e) => { if (e.key === 'Enter') apply('document', document); }}
        />
      </form>
      <Card flush>
        {query.isLoading ? (
          <SkeletonRows label={t('common.loading')} />
        ) : query.isError ? (
          <EmptyState tone="error" title={t('errors.unknown')} action={<Button variant="secondary" onClick={() => void query.refetch()}>{t('common.retry')}</Button>} />
        ) : !data || data.items.length === 0 ? (
          <EmptyState title={t('audit.empty')} />
        ) : (
          <>
            <Table columns={columns} rows={data.items} rowKey={(r) => String(r.seq)} />
            <Pager
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              summary={t('common.pageSummary', { from: (data.page - 1) * data.pageSize + 1, to: Math.min(data.total, (data.page - 1) * data.pageSize + data.items.length), total: data.total })}
              previousLabel={t('common.previous')}
              nextLabel={t('common.next')}
              onPage={(p) => {
                const next = new URLSearchParams(params);
                next.set('page', String(p));
                setParams(next);
              }}
            />
          </>
        )}
      </Card>
    </>
  );
}
