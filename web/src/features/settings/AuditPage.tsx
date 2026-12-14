import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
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

/**
 * What changed, field by field, as nodes: a date value becomes its own run inside the line instead of
 * words in a string. The ninety-character cap is applied to the text the line carries, and the line is
 * shortened by dropping whole pairs rather than by cutting a date in half.
 */
function detailsOf(row: AuditEntry, t: TFunction, lang: string): ReactNode {
  const src = row.after ?? row.before;
  if (!src) return '';
  const show = (v: unknown): ReactNode => {
    if (Array.isArray(v)) return v.map((x, i) => (typeof x === 'string' ? t(`audit.field.${x}`, { defaultValue: x }) : <span key={i}>{show(x)}</span>));
    if (v && typeof v === 'object') return JSON.stringify(v);
    const text = String(v);
    if (/^\d{4}-\d{2}-\d{2}T/.test(text)) return <DateText value={text} withTime />;
    return t(`status.${text}`, { defaultValue: text });
  };
  const textOf = (v: unknown): string => {
    if (Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? t(`audit.field.${x}`, { defaultValue: x }) : textOf(x))).join('، ');
    if (v && typeof v === 'object') return JSON.stringify(v);
    const text = String(v);
    return /^\d{4}-\d{2}-\d{2}T/.test(text) ? formatDateTime(text, lang) : t(`status.${text}`, { defaultValue: text });
  };
  const pairs = Object.entries(src).filter(([k, v]) => v !== null && !HIDDEN_KEY.test(k));
  // Every value was null or hidden: the line is empty, not a crash on a pair that is not there.
  if (pairs.length === 0) return '';
  const kept: typeof pairs = [];
  let length = 0;
  for (const [k, v] of pairs) {
    const label = t(`audit.field.${k}`, { defaultValue: k });
    const piece = `${label}: ${textOf(v)}`;
    const next = length === 0 ? piece.length : length + 3 + piece.length;
    if (next > 90) break;
    kept.push([k, v]);
    length = next;
  }
  if (kept.length === 0) {
    // One pair longer than the cap on its own. A date is never cut: it is short, and a cut date is the
    // defect this whole pass removes. Anything else is trimmed as text, which is what a long note wants.
    const [k, v] = pairs[0]!;
    const label = t(`audit.field.${k}`, { defaultValue: k });
    const isDate = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v);
    if (isDate) return <>{label}: {show(v)}</>;
    return `${label}: ${textOf(v).slice(0, Math.max(1, 90 - label.length - 2))}…`;
  }
  return (
    <>
      {kept.map(([k, v], i) => (
        <span key={k}>
          {i > 0 ? ' · ' : ''}
          {t(`audit.field.${k}`, { defaultValue: k })}: {show(v)}
        </span>
      ))}
      {kept.length < pairs.length ? '…' : ''}
    </>
  );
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
    // Seconds here and nowhere else: the audit log is the record where two events share a minute.
    { key: 'when', header: t('audit.colWhen'), render: (r) => <DateText value={r.at} withTime seconds /> },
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
