import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Link2, Paperclip, Plus, Trash2, Unlink, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Card, Dialog, EmptyState, Input, Pager, Select, SkeletonRows, Table, Textarea, useToast, type Column } from '../../../design-system/components';
import { FactoryScope } from '../../../layout/FactoryScope';
import { DateField } from '../../../shared/DateField';
import { PageHeader } from '../../../layout/PageHeader';
import { downloadFile } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import type { ArchiveItem } from '../../../shared/api/types';
import { ALL_SITES, useAuth } from '../../../shared/auth/AuthContext';
import { DateFieldValue, DateText } from '../../../shared/DateText';
import { useApiError } from '../../../shared/hooks/useApiError';
import { NavisionArchive } from '.././NavisionArchive';
import '.././ArchivePage.css';
import { useDebouncedCallback } from '../../../shared/hooks/useDebouncedCallback';
import { RuleDialog } from './part_2';
import { AddDialog } from './part_5';
import { DetailDialog } from './part_6';

export function ArchivePage() {
  const { t } = useTranslation();
  const { profile, can, activeSite } = useAuth();
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [ruleOpen, setRuleOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(params.get('open'));

  // The factory filter defaults to the topbar factory when one is selected.
  const siteFilter = params.get('site_id') ?? (activeSite !== ALL_SITES ? activeSite : '');
  const apiParams = new URLSearchParams(params);
  apiParams.delete('tab');
  apiParams.delete('open');
  if (siteFilter) apiParams.set('site_id', siteFilter);
  else apiParams.delete('site_id');
  const query = useQuery({ queryKey: ['archive', apiParams.toString()], queryFn: () => queries.archiveItems(apiParams) });

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    setParams(next);
  };
  // Typing searches after a short pause instead of on blur; the debounce
  // keeps one request per pause, never one per keystroke.
  const debouncedUpdate = useDebouncedCallback(update, 300);


  const columns: Column<ArchiveItem>[] = [
    { key: 'date', header: t('archive.date'), render: (r) => <DateFieldValue value={r.docDate} /> },
    { key: 'type', header: t('common.type'), render: (r) => r.typeCode },
    { key: 'title', header: t('archive.fieldTitle'), render: (r) => r.title },
    { key: 'ref', header: t('archive.reference'), render: (r) => r.referenceNo ?? '' },
    { key: 'factory', header: t('common.factory'), render: (r) => r.siteCode },
    { key: 'files', header: t('archive.files'), render: (r) => t('archive.fileCount', { count: r.fileCount }) },
  ];

  const data = query.data;
  const filtered = ['q', 'type', 'year', 'month', 'day', 'date_from', 'date_to', 'mine', 'has_files'].some((k) => params.get(k)) || !!siteFilter;
  const tab = params.get('tab') === 'navision' ? 'navision' : 'local';
  const setTab = (next: 'local' | 'navision') => {
    const p2 = new URLSearchParams(params);
    if (next === 'navision') p2.set('tab', 'navision');
    else p2.delete('tab');
    setParams(p2);
  };

  return (
    <>
      <FactoryScope />
      <PageHeader
        title={t('archive.title')}
        subtitle={t('archive.subtitle')}
        actions={
          <>
            {can('archiveManage') && <Button variant="secondary" onClick={() => setRuleOpen(true)}>{t('archive.ruleButton')}</Button>}
            {can('archiveUpload') ? (
              <Button onClick={() => setAddOpen(true)}>
                <Plus size={15} />
                {t('archive.add')}
              </Button>
            ) : undefined}
          </>
        }
      />
      <div className="archive-tabs" role="tablist">
        <Button type="button" variant={tab === 'local' ? 'primary' : 'secondary'} onClick={() => setTab('local')}>{t('archive.tabLocal')}</Button>
        <Button type="button" variant={tab === 'navision' ? 'primary' : 'secondary'} onClick={() => setTab('navision')}>{t('archive.tabNavision')}</Button>
      </div>
      {tab === 'navision' ? (
        <NavisionArchive />
      ) : (
        <>
      <form className="docfilters" onSubmit={(e) => e.preventDefault()}>
        <div className="docfilters__search">
          <Input label={t('common.search')} defaultValue={params.get('q') ?? ''} placeholder={can('archiveCrossSearch') ? t('archive.searchPlaceholderCross') : t('archive.searchPlaceholder')} maxLength={100} onChange={(e) => debouncedUpdate('q', e.target.value.trim())} />
        </div>
        <Input label={t('common.type')} defaultValue={params.get('type') ?? ''} placeholder={t('archive.typePlaceholder')} maxLength={40} onChange={(e) => debouncedUpdate('type', e.target.value.trim())} />
        <Select label={t('common.factory')} value={siteFilter} onChange={(e) => update('site_id', e.target.value)}>
          <option value="">{t('topbar.allFactories')}</option>
          {(profile?.sites ?? []).map((s) => (
            <option key={s.id} value={s.id}>{s.code}</option>
          ))}
        </Select>
        <Input label={t('archive.year')} type="number" min={1900} max={2100} placeholder={t('archive.year')} value={params.get('year') ?? ''} onChange={(e) => update('year', e.target.value)} style={{ width: '6.5rem' }} />
        <Input label={t('archive.month')} type="number" min={1} max={12} placeholder={t('archive.month')} value={params.get('month') ?? ''} onChange={(e) => update('month', e.target.value)} style={{ width: '5.5rem' }} />
        <Input label={t('archive.day')} type="number" min={1} max={31} placeholder={t('archive.day')} value={params.get('day') ?? ''} onChange={(e) => update('day', e.target.value)} style={{ width: '5.5rem' }} />
        <DateField label={t('archive.dateFrom')} value={params.get('date_from') ?? ''} onChange={(v) => update('date_from', v)} />
        <DateField label={t('archive.dateTo')} value={params.get('date_to') ?? ''} onChange={(v) => update('date_to', v)} />
        <Select label={t('archive.mineOnly')} value={params.get('mine') ?? ''} onChange={(e) => update('mine', e.target.value)}>
          <option value="">{t('common.all')}</option>
          <option value="1">{t('archive.mineOnly')}</option>
        </Select>
        <Select label={t('archive.hasFiles')} value={params.get('has_files') ?? ''} onChange={(e) => update('has_files', e.target.value)}>
          <option value="">{t('common.all')}</option>
          <option value="1">{t('archive.hasFiles')}</option>
          <option value="0">{t('archive.noFiles')}</option>
        </Select>
        <Select label={t('archive.sort')} value={params.get('sort') ?? 'docDate'} onChange={(e) => update('sort', e.target.value === 'docDate' ? '' : e.target.value)}>
          <option value="docDate">{t('archive.sortDocDate')}</option>
          <option value="created">{t('archive.sortCreated')}</option>
          <option value="title">{t('archive.sortTitle')}</option>
        </Select>
      </form>
      <Card flush>
        {query.isLoading ? (
          <SkeletonRows label={t('common.loading')} />
        ) : query.isError ? (
          <EmptyState tone="error" title={t('errors.unknown')} action={<Button variant="secondary" onClick={() => void query.refetch()}>{t('common.retry')}</Button>} />
        ) : data!.items.length === 0 ? (
          <EmptyState title={filtered ? t('archive.noResults') : t('archive.empty')} body={filtered ? undefined : t('archive.emptyHint')} />
        ) : (
          <>
            <Table columns={columns} rows={data!.items} rowKey={(r) => r.id} onRowClick={(r) => setOpenId(r.id)} />
            <Pager
              page={data!.page}
              pageSize={data!.pageSize}
              total={data!.total}
              summary={t('common.pageSummary', { from: (data!.page - 1) * data!.pageSize + 1, to: Math.min(data!.page * data!.pageSize, data!.total), total: data!.total })}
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
      )}
      {ruleOpen && <RuleDialog onClose={() => setRuleOpen(false)} />}
      {addOpen && <AddDialog onClose={() => setAddOpen(false)} onDone={() => { setAddOpen(false); void queryClient.invalidateQueries({ queryKey: ['archive'] }); }} />}
      {openId && <DetailDialog id={openId} onClose={() => setOpenId(null)} onChanged={() => { setOpenId(null); void queryClient.invalidateQueries({ queryKey: ['archive'] }); }} />}
    </>
  );
}
