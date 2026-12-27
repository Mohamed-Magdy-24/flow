import type { UseQueryResult } from '@tanstack/react-query';
import type { queries } from '../../shared/api/queries';
import { useTranslation } from 'react-i18next';
import { Card, EmptyState, Input, Pager, Select, SkeletonRows, Table, type Column } from '../../design-system/components';
import { DateField } from '../../shared/DateField';
import { DateFieldValue } from '../../shared/DateText';
import type { NavArchivePaper, NavArchiveSource } from '../../shared/api/types';
type NavArchivePapers = Awaited<ReturnType<typeof queries.navArchivePapers>>;

type Props = {
  sources: NavArchiveSource[];
  selected?: NavArchiveSource;
  sourceKey: string;
  setSourceKey: (value: string) => void;
  q: string; setQ: (value: string) => void;
  type: string; setType: (value: string) => void;
  from: string; setFrom: (value: string) => void;
  to: string; setTo: (value: string) => void;
  page: number; setPage: (page: number) => void;
  papers: UseQueryResult<NavArchivePapers>;
  data?: NavArchivePapers;
};

export function NavisionArchiveView({ sources, selected, setSourceKey, q, setQ, type, setType, from, setFrom, to, setTo, setPage, papers, data }: Props) {
  const { t, i18n } = useTranslation();
  const columns: Column<NavArchivePaper>[] = [
    { key: 'date', header: t('archive.navDate'), render: (row) => row.date ? <DateFieldValue value={row.date} /> : '—' },
    { key: 'type', header: t('archive.navType'), render: (row) => row.type },
    { key: 'key', header: t('archive.navKey'), render: (row) => <span dir="ltr">{row.key}</span> },
    { key: 'title', header: t('archive.navTitle'), render: (row) => row.title },
  ];
  return (
    <>
      <p className="archive-hint">{t('archive.navHint')}</p>
      <form className="docfilters" onSubmit={(event) => event.preventDefault()}>
        <Select label={t('archive.navSource')} value={selected ? `${selected.integrationId}:${selected.sourceId}` : ''}
          onChange={(event) => { setSourceKey(event.target.value); setPage(1); }}>
          {sources.map((source) => (
            <option key={`${source.integrationId}:${source.sourceId}`} value={`${source.integrationId}:${source.sourceId}`}>
              {`${i18n.language === 'ar' ? source.connectionNameAr : source.connectionNameEn} · ${source.name}${source.siteId ? ` · ${i18n.language === 'ar' ? source.siteNameAr ?? source.siteNameEn ?? '' : source.siteNameEn ?? source.siteNameAr ?? ''}` : ''} (${source.mine ? t('archive.navMine') : t('archive.navSharedBy', { name: source.ownerName ?? '' })})`}
            </option>
          ))}
        </Select>
        <div className="docfilters__search"><Input label={t('common.search')} defaultValue={q} maxLength={100} onBlur={(event) => { setQ(event.target.value); setPage(1); }} /></div>
        <Input label={t('common.type')} defaultValue={type} maxLength={80} onBlur={(event) => { setType(event.target.value); setPage(1); }} />
        <DateField label={t('archive.dateFrom')} value={from} onChange={(value) => { setFrom(value); setPage(1); }} />
        <DateField label={t('archive.dateTo')} value={to} onChange={(value) => { setTo(value); setPage(1); }} />
      </form>
      {data?.truncated && <p className="archive-hint">{t('archive.navTruncated')}</p>}
      <Card flush>
        {papers.isLoading ? <SkeletonRows label={t('common.loading')} /> :
          papers.isError ? <EmptyState tone="error" title={t('errors.unknown')} /> :
          data!.items.length === 0 ? <EmptyState title={t('archive.navEmpty')} /> : (
            <>
              <Table columns={columns} rows={data!.items} rowKey={(row) => row.key} />
              <Pager page={data!.page} pageSize={data!.pageSize} total={data!.total}
                summary={t('common.pageSummary', { from: (data!.page - 1) * data!.pageSize + 1, to: Math.min(data!.page * data!.pageSize, data!.total), total: data!.total })}
                previousLabel={t('common.previous')} nextLabel={t('common.next')} onPage={setPage} />
            </>
          )}
      </Card>
    </>
  );
}
