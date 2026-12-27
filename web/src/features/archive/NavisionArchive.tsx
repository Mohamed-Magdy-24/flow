import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState, SkeletonRows } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { NavisionArchiveView } from './NavisionArchiveView';
export function NavisionArchive() {
  const { t } = useTranslation();
  const sources = useQuery({ queryKey: ['nav-archive-sources'], queryFn: queries.navArchiveSources });
  const [filters, setFilters] = useState({ sourceKey: '', q: '', type: '', from: '', to: '', page: 1 });
  const patch = (part: Partial<typeof filters>) => setFilters((prev) => ({ ...prev, ...part }));
  const { sourceKey, q, type, from, to, page } = filters;
  const setSourceKey = (sourceKey: string) => patch({ sourceKey });
  const setQ = (q: string) => patch({ q });
  const setType = (type: string) => patch({ type });
  const setFrom = (from: string) => patch({ from });
  const setTo = (to: string) => patch({ to });
  const setPage = (page: number) => patch({ page });
  const items = sources.data?.items ?? [];
  const selected = items.find((source) => `${source.integrationId}:${source.sourceId}` === sourceKey) ?? items[0];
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
  return (
    <NavisionArchiveView
      sources={items} selected={selected} sourceKey={sourceKey} setSourceKey={setSourceKey}
      q={q} setQ={setQ} type={type} setType={setType} from={from} setFrom={setFrom}
      to={to} setTo={setTo} page={page} setPage={setPage} papers={papers} data={papers.data}
    />
  );
}
