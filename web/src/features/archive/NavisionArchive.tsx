import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, EmptyState, Input, Pager, Select, SkeletonRows, Table, type Column } from '../../design-system/components';
import { DateField } from '../../shared/DateField';
import { DateFieldValue } from '../../shared/DateText';
import { queries } from '../../shared/api/queries';
import type { NavArchivePaper } from '../../shared/api/types';

/**
 * The Navision archive: papers read live from NAV through the reader's own
 * connection (or one shared with them), so NAV's own permissions decide what
 * this account sees. Nothing is copied into Flow's archive.
 */
export function NavisionArchive() {
  const { t, i18n } = useTranslation();
  const sources = useQuery({ queryKey: ['nav-archive-sources'], queryFn: queries.navArchiveSources });
  const [sourceKey, setSourceKey] = useState('');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const items = sources.data?.items ?? [];
  const selected = items.find((s) => `${s.integrationId}:${s.sourceId}` === sourceKey) ?? items[0];

  const params = new URLSearchParams({ page: String(page) });
  if (q.trim()) params.set('q', q.trim());
  if (type.trim()) params.set('type', type.trim());
  if (from) params.set('from', from);
  if (to) params.set('to', to);

  const papers = useQuery({
    queryKey: ['nav-archive-papers', selected?.integrationId, selected?.sourceId, params.toString()],
    queryFn: () => queries.navArchivePapers(selected!.integrationId, selected!.sourceId, params),
    enabled: Boolean(selected),
  });

  if (sources.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (items.length === 0) return <EmptyState title={t('archive.navNoSources')} />;

  const columns: Column<NavArchivePaper>[] = [
    { key: 'date', header: t('archive.navDate'), render: (r) => (r.date ? <DateFieldValue value={r.date} /> : '—') },
    { key: 'type', header: t('archive.navType'), render: (r) => r.type },
    { key: 'key', header: t('archive.navKey'), render: (r) => <span dir="ltr">{r.key}</span> },
    { key: 'title', header: t('archive.navTitle'), render: (r) => r.title },
  ];
  const data = papers.data;

  return (
    <>
      <p className="archive-hint">{t('archive.navHint')}</p>
      <form className="docfilters" onSubmit={(e) => e.preventDefault()}>
        <Select
          label={t('archive.navSource')}
          value={selected ? `${selected.integrationId}:${selected.sourceId}` : ''}
          onChange={(e) => { setSourceKey(e.target.value); setPage(1); }}
        >
          {items.map((s) => (
            <option key={`${s.integrationId}:${s.sourceId}`} value={`${s.integrationId}:${s.sourceId}`}>
              {`${i18n.language === 'ar' ? s.connectionNameAr : s.connectionNameEn} · ${s.name}${s.siteId ? ` · ${i18n.language === 'ar' ? s.siteNameAr ?? s.siteNameEn ?? '' : s.siteNameEn ?? s.siteNameAr ?? ''}` : ''} (${s.mine ? t('archive.navMine') : t('archive.navSharedBy', { name: s.ownerName ?? '' })})`}
            </option>
          ))}
        </Select>
        <div className="docfilters__search">
          <Input label={t('common.search')} defaultValue={q} maxLength={100} onBlur={(e) => { setQ(e.target.value); setPage(1); }} />
        </div>
        <Input label={t('common.type')} defaultValue={type} maxLength={80} onBlur={(e) => { setType(e.target.value); setPage(1); }} />
        <DateField label={t('archive.dateFrom')} value={from} onChange={(v) => { setFrom(v); setPage(1); }} />
        <DateField label={t('archive.dateTo')} value={to} onChange={(v) => { setTo(v); setPage(1); }} />
      </form>
      {data?.truncated && <p className="archive-hint">{t('archive.navTruncated')}</p>}
      <Card flush>
        {papers.isLoading ? (
          <SkeletonRows label={t('common.loading')} />
        ) : papers.isError ? (
          <EmptyState tone="error" title={t('errors.unknown')} />
        ) : data!.items.length === 0 ? (
          <EmptyState title={t('archive.navEmpty')} />
        ) : (
          <>
            <Table columns={columns} rows={data!.items} rowKey={(r) => r.key} />
            <Pager
              page={data!.page}
              pageSize={data!.pageSize}
              total={data!.total}
              summary={t('common.pageSummary', { from: (data!.page - 1) * data!.pageSize + 1, to: Math.min(data!.page * data!.pageSize, data!.total), total: data!.total })}
              previousLabel={t('common.previous')}
              nextLabel={t('common.next')}
              onPage={setPage}
            />
          </>
        )}
      </Card>
    </>
  );
}
