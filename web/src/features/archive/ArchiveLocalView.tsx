import type { UseQueryResult } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button, Card, EmptyState, Input, Pager, Select, SkeletonRows, Table, type Column } from '../../design-system/components';
import { DateField } from '../../shared/DateField';
import { DateFieldValue } from '../../shared/DateText';
import type { ArchiveItem, Paged, Profile } from '../../shared/api/types';
// The filter row's own stylesheet: without it every filter stretches to the full width and the row
// becomes a list under each other, which is the thing he asked to have fixed.
import '../documents/DocumentListPage.css';

type Props = {
  params: URLSearchParams;
  profile: Profile | null;
  can: (action: string) => boolean;
  siteFilter: string;
  update: (key: string, value: string) => void;
  debouncedUpdate: (key: string, value: string) => void;
  query: UseQueryResult<Paged<ArchiveItem>>;
  filtered: boolean;
  setOpenId: (id: string) => void;
  setParams: (params: URLSearchParams) => void;
};

export function ArchiveFilters({ params, profile, can, siteFilter, update, debouncedUpdate, setParams }: Props) {
  const { t } = useTranslation();
  return (
    <form className="docfilters docfilters--labelled" onSubmit={(event) => event.preventDefault()}>
      <div className="docfilters__search">
        <Input label={t('common.search')} defaultValue={params.get('q') ?? ''}
          placeholder={can('archiveCrossSearch') ? t('archive.searchPlaceholderCross') : t('archive.searchPlaceholder')}
          maxLength={100} onChange={(event) => debouncedUpdate('q', event.target.value.trim())} />
      </div>
      {/* His words: the type is a choice from the types the administrator made, never free text, and
          only those this account may use appear. profile.typeCodes is exactly that list. */}
      <Select label={t('common.type')} value={params.get('type') ?? ''}
        onChange={(event) => update('type', event.target.value)}>
        <option value="">{t('archive.allTypes')}</option>
        {(profile?.typeCodes ?? []).map((code) => <option key={code} value={code}>{t(`docTypes.${code}`, { defaultValue: code })}</option>)}
      </Select>
      <Select label={t('common.factory')} value={siteFilter} onChange={(event) => update('site_id', event.target.value)}>
        <option value="">{t('topbar.allFactories')}</option>
        {(profile?.sites ?? []).map((site) => <option key={site.id} value={site.id}>{site.code}</option>)}
      </Select>
      <DateField label={t('archive.dateFrom')} value={params.get('date_from') ?? ''}
        onChange={(value) => update('date_from', value)} />
      <DateField label={t('archive.dateTo')} value={params.get('date_to') ?? ''}
        onChange={(value) => update('date_to', value)} />
      {/* His words: the finished papers of mine and of my department both have to appear. */}
      <Select label={t('archive.whose')} value={params.get('whose') ?? (params.get('mine') === '1' ? 'mine' : '')}
        onChange={(event) => {
          // One change, so the old mine-only flag cannot survive beside the new choice.
          const next = new URLSearchParams(params);
          next.delete('mine');
          next.delete('page');
          if (event.target.value) next.set('whose', event.target.value); else next.delete('whose');
          setParams(next);
        }}>
        <option value="">{t('common.all')}</option>
        <option value="mine">{t('archive.whoseMine')}</option>
        <option value="department">{t('archive.whoseDepartment')}</option>
      </Select>
      <Select label={t('archive.hasFiles')} value={params.get('has_files') ?? ''}
        onChange={(event) => update('has_files', event.target.value)}>
        <option value="">{t('common.all')}</option><option value="1">{t('archive.hasFiles')}</option>
        <option value="0">{t('archive.noFiles')}</option>
      </Select>
      <Select label={t('archive.sort')} value={params.get('sort') ?? 'docDate'}
        onChange={(event) => update('sort', event.target.value === 'docDate' ? '' : event.target.value)}>
        <option value="docDate">{t('archive.sortDocDate')}</option>
        <option value="created">{t('archive.sortCreated')}</option>
        <option value="title">{t('archive.sortTitle')}</option>
      </Select>
    </form>
  );
}

function ArchiveResults(props: Props) {
  const { t } = useTranslation();
  const { params, query, filtered, setOpenId, setParams } = props;
  const columns: Column<ArchiveItem>[] = [
    { key: 'date', header: t('archive.date'), render: (row) => <DateFieldValue value={row.docDate} /> },
    // His words: "There is a small letter/mark next to the document that is not understood - remove it or
    // clarify it." The column printed the raw code (CDV), which reads as a mark unless you know the
    // catalogue. It prints the paper's name, and falls back to the code only when the name is unknown.
    { key: 'type', header: t('common.type'), render: (row) => t(`docTypes.${row.typeCode}`, { defaultValue: row.typeCode }) },
    { key: 'title', header: t('archive.fieldTitle'), render: (row) => row.title },
    { key: 'ref', header: t('archive.reference'), render: (row) => row.referenceNo ?? '' },
    { key: 'factory', header: t('common.factory'), render: (row) => row.siteCode },
    { key: 'files', header: t('archive.files'), render: (row) => t('archive.fileCount', { count: row.fileCount }) },
  ];
  const data = query.data;
  return (
    <Card flush>
      {query.isLoading ? <SkeletonRows label={t('common.loading')} /> :
        query.isError ? <EmptyState tone="error" title={t('errors.unknown')}
          action={<Button variant="secondary" onClick={() => void query.refetch()}>{t('common.retry')}</Button>} /> :
        data!.items.length === 0 ? <EmptyState title={filtered ? t('archive.noResults') : t('archive.empty')}
          body={filtered ? undefined : t('archive.emptyHint')} /> : (
          <>
            <Table columns={columns} rows={data!.items} rowKey={(row) => row.id}
              onRowClick={(row) => setOpenId(row.id)} />
            <Pager page={data!.page} pageSize={data!.pageSize} total={data!.total}
              summary={t('common.pageSummary', {
                from: (data!.page - 1) * data!.pageSize + 1,
                to: Math.min(data!.page * data!.pageSize, data!.total),
                total: data!.total,
              })}
              previousLabel={t('common.previous')} nextLabel={t('common.next')}
              onPage={(page) => {
                const next = new URLSearchParams(params);
                next.set('page', String(page));
                setParams(next);
              }} />
          </>
        )}
    </Card>
  );
}

export function ArchiveLocalView(props: Props) {
  return (
    <>
      <ArchiveFilters {...props} />
      <ArchiveResults {...props} />
    </>
  );
}
