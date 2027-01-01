import type { TFunction } from 'i18next';
import { Button, Card, EmptyState, Input, Pager, SkeletonRows, Table, type Column } from '../../design-system/components';
import type { AuditEntry } from '../../shared/api/types';
import { DateText } from '../../shared/DateText';
import { detailsOf } from './auditDetails';
import '../documents/DocumentListPage.css';

type AuditData = { items: AuditEntry[]; page: number; pageSize: number; total: number };

export function AuditFilters({ user, document, t, onUser, onDocument, onApply }: {
  user: string;
  document: string;
  t: TFunction;
  onUser: (value: string) => void;
  onDocument: (value: string) => void;
  onApply: (key: string, value: string) => void;
}) {
  return (
    <form className="docfilters" onSubmit={(event) => event.preventDefault()}>
      <Input label={t('audit.userFilter')} aria-label={t('audit.userFilter')} placeholder={t('audit.userFilter')} value={user} onChange={(event) => onUser(event.target.value)} onBlur={() => onApply('user', user)} onKeyDown={(event) => { if (event.key === 'Enter') onApply('user', user); }} />
      <Input label={t('audit.docFilter')} aria-label={t('audit.docFilter')} placeholder={t('audit.docFilter')} value={document} onChange={(event) => onDocument(event.target.value)} onBlur={() => onApply('document', document)} onKeyDown={(event) => { if (event.key === 'Enter') onApply('document', document); }} />
    </form>
  );
}

export function AuditResults({ data, loading, error, t, language, onRetry, onPage }: {
  data: AuditData | undefined;
  loading: boolean;
  error: boolean;
  t: TFunction;
  language: string;
  onRetry: () => void;
  onPage: (page: number) => void;
}) {
  const columns: Column<AuditEntry>[] = [
    { key: 'when', header: t('audit.colWhen'), render: (row) => <DateText value={row.at} withTime seconds /> },
    { key: 'user', header: t('audit.colUser'), render: (row) => row.actorName ? `${row.actorName} (${row.actorEmail})` : t('audit.system') },
    { key: 'action', header: t('audit.colAction'), render: (row) => t(`audit.action.${row.action}`, { defaultValue: row.action }) },
    { key: 'entity', header: t('audit.colEntity'), render: (row) => t(`audit.entity.${row.entity}`, { defaultValue: row.entity }) },
    { key: 'doc', header: t('audit.colDocument'), render: (row) => row.documentNumber ?? '—' },
    { key: 'details', header: t('audit.colDetails'), render: (row) => <span title={JSON.stringify({ before: row.before, after: row.after })}>{detailsOf(row, t, language)}</span> },
  ];
  return (
    <Card flush>
      {loading ? <SkeletonRows label={t('common.loading')} /> : error ? <EmptyState tone="error" title={t('errors.unknown')} action={<Button variant="secondary" onClick={onRetry}>{t('common.retry')}</Button>} /> : !data || data.items.length === 0 ? <EmptyState title={t('audit.empty')} /> : (
        <>
          <Table columns={columns} rows={data.items} rowKey={(row) => String(row.seq)} />
          <Pager
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            summary={t('common.pageSummary', { from: (data.page - 1) * data.pageSize + 1, to: Math.min(data.total, (data.page - 1) * data.pageSize + data.items.length), total: data.total })}
            previousLabel={t('common.previous')}
            nextLabel={t('common.next')}
            onPage={onPage}
          />
        </>
      )}
    </Card>
  );
}
