import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { EmptyState, Pager, Table, type Column, Badge } from '../../design-system/components';
import { type DocumentListItem, type Paged } from '../../shared/api/types';
import { appLocale, formatAmount } from '../../shared/format';
import { StatusBadge } from './StatusBadge';
import { DateText } from '../../shared/DateText';

interface Selection {
  selected: Set<string>;
  onToggle: (id: string) => void;
  onToggleAll: (ids: string[], on: boolean) => void;
}
interface Props {
  data: Paged<DocumentListItem>;
  emptyTitle: string;
  emptyBody?: string;
  onPage?: (page: number) => void;
  selection?: Selection;
}
function useDocumentColumns(data: Paged<DocumentListItem>, selection?: Selection): Column<DocumentListItem>[] {
  const { t, i18n } = useTranslation();
  return useMemo(() => [ ...(selection ? [ { key: 'select',
            header: (
              <input
                type="checkbox"
                aria-label={t('approvals.selectAll')}
                checked={data.items.length > 0 && data.items.every((d) => selection.selected.has(d.id))}
                onChange={(e) => selection.onToggleAll(data.items.map((d) => d.id), e.target.checked)}
              />
            ),
            render: (d: DocumentListItem) => (
              <input
                type="checkbox"
                aria-label={t('approvals.selectRow')}
                checked={selection.selected.has(d.id)}
                onClick={(e) => e.stopPropagation()}
                onChange={() => selection.onToggle(d.id)}
              />
            ),
          } as Column<DocumentListItem>,
        ]
      : []),
    {
      key: 'number',
      header: t('common.number'),
      render: (d) =>
        d.number ? (
          <Link to={`/documents/${d.id}`} className="doc-number-link" onClick={(e) => e.stopPropagation()}>
            {d.number}
          </Link>
        ) : (
          t('common.draftNumber')
        ),
    },
    {
      key: 'type',
      header: t('common.type'),
      render: (d) =>
        (i18n.language === 'ar' ? d.typeNameAr ?? d.typeNameEn : d.typeNameEn ?? d.typeNameAr) ||
        t(`docTypes.${d.typeCode}`, { defaultValue: d.typeCode }),
    },
    { key: 'summary', header: t('common.summary'), render: (d) => d.summary },
    { key: 'amount', header: t('common.amount'), render: (d) => formatAmount(d.amount, d.currency, appLocale(i18n.language)) },
    { key: 'status', header: t('common.status'), render: (d) => <StatusBadge status={d.status} /> },
    {
      key: 'holder',
      header: t('common.holder'),
      render: (d) =>
        d.stepRole ? (
          <span>
            {t('common.step', { step: d.currentStep })} · {t(`roles.${d.stepRole}`)}
            {d.onBehalf && <span style={{ marginInlineStart: 'var(--space-2)' }}><Badge tone="warning">{t('approvals.onBehalf')}</Badge></span>}
          </span>
        ) : (
          ''
        ),
    },
    { key: 'factory', header: t('common.factory'), render: (d) => d.siteCode },
    { key: 'creator', header: t('common.creator'), render: (d) => <>{d.creatorName}{d.creatorPublicId && <span style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: 'var(--text-xs)' }}>{d.creatorPublicId}</span>}</> },
    { key: 'updated', header: t('common.updated'), render: (d) => <DateText value={d.updatedAt} withTime /> },
  ], [data, selection, t, i18n.language]);
}

export function DocumentTable({ data, emptyTitle, emptyBody, onPage, selection }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const columns = useDocumentColumns(data, selection);
  if (data.items.length === 0) return <EmptyState title={emptyTitle} {...(emptyBody ? { body: emptyBody } : {})} />;
  const from = (data.page - 1) * data.pageSize + 1;
  const to = Math.min(data.total, from + data.items.length - 1);
  return (
    <>
      <Table columns={columns} rows={data.items} rowKey={(d) => d.id} onRowClick={(d) => navigate(`/documents/${d.id}`)} />
      {onPage && data.total > data.pageSize && (
      <Pager
        page={data.page}
        pageSize={data.pageSize}
        total={data.total}
        summary={t('common.pageSummary', { from, to, total: data.total })}
        previousLabel={t('common.previous')}
        nextLabel={t('common.next')}
        onPage={onPage}
      />
      )}
    </>
  );
}
