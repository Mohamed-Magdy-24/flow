import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Link2, Paperclip, Plus, Trash2, Unlink, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Card, Dialog, EmptyState, Input, Pager, Select, SkeletonRows, Table, Textarea, useToast, type Column } from '../../design-system/components';
import { FactoryScope } from '../../layout/FactoryScope';
import { DateField } from '../../shared/DateField';
import { PageHeader } from '../../layout/PageHeader';
import { downloadFile } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { ArchiveItem } from '../../shared/api/types';
import { ALL_SITES, useAuth } from '../../shared/auth/AuthContext';

import { DateFieldValue, DateText } from '../../shared/DateText';
import { useApiError } from '../../shared/hooks/useApiError';
import { NavisionArchive } from './NavisionArchive';
import './ArchivePage.css';
import { useDebouncedCallback } from '../../shared/hooks/useDebouncedCallback';

const formatSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/** The archive: legacy files uploaded as searchable records, outside the approval workflow. */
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

/** The automatic rule: how many days after a document closes it is filed into the archive. CFO and GM only. */
function RuleDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const policy = useQuery({ queryKey: ['archive-policy'], queryFn: () => queries.archivePolicy() });
  const [typed, setTyped] = useState<string | null>(null);
  const value = typed ?? String(policy.data?.autoArchiveDays ?? '');
  const days = Number(value);
  const valid = value.trim() !== '' && Number.isInteger(days) && days >= 0 && days <= 3650;

  const save = useMutation({
    mutationFn: () => queries.archivePolicySet(days),
    onSuccess: async () => {
      toast('success', t('archive.ruleSaved'));
      await queryClient.invalidateQueries({ queryKey: ['archive-policy'] });
      onClose();
    },
    onError: (e) => toast('error', apiError(e)),
  });

  return (
    <Dialog
      title={t('archive.ruleTitle')}
      onClose={onClose}
      actions={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button disabled={!valid || policy.isLoading} loading={save.isPending} onClick={() => save.mutate()}>{t('common.save')}</Button>
        </>
      }
    >
      <Input label={t('archive.ruleLabel')} type="number" min={0} max={3650} step={1} value={value} hint={t('archive.ruleHint')} onChange={(e) => setTyped(e.target.value)} />
    </Dialog>
  );
}

type ImportReport = { created: number; duplicates: number; failed: number; rows: { file: string; status: string; error?: string }[] };
class ImportNothing extends Error {}

function AddDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const { profile, activeSite } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const fileRef = useRef<HTMLInputElement>(null);
  const defaultSite = activeSite !== ALL_SITES ? activeSite : (profile?.sites[0]?.id ?? '');
  const [siteId, setSiteId] = useState(defaultSite);
  const [typeCode, setTypeCode] = useState('');
  const [title, setTitle] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [docDate, setDocDate] = useState('');
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [bulk, setBulk] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);
  const isZip = files.length === 1 && /\.zip$/i.test(files[0]!.name);

  const save = useMutation({
    mutationFn: async () => {
      if (isZip) {
        const r = await queries.archiveImport(files[0]!, { siteId, typeCode: typeCode.trim(), docDate });
        setReport(r);
        if (r.created === 0) throw new ImportNothing();
        return r;
      } else if (bulk) {
        for (const f of files) {
          const item = await queries.archiveCreate({ siteId, typeCode: typeCode.trim(), title: f.name, referenceNo: referenceNo.trim() || undefined, docDate, notes: notes.trim() || undefined });
          await queries.archiveUpload(item.id, f);
        }
      } else {
        const item = await queries.archiveCreate({ siteId, typeCode: typeCode.trim(), title: title.trim(), referenceNo: referenceNo.trim() || undefined, docDate, notes: notes.trim() || undefined });
        for (const f of files) await queries.archiveUpload(item.id, f);
      }
    },
    onSuccess: (r) => {
      if (r) { toast('success', t('archive.importDone', { count: r.created })); return; }
      toast('success', t('archive.created')); onDone();
    },
    onError: (e) => { if (!(e instanceof ImportNothing)) toast('error', apiError(e)); },
  });

  const ready = !!siteId && !!typeCode.trim() && !!docDate && (isZip ? files.length === 1 : bulk ? files.length > 0 : !!title.trim());
  // A panel that closes on any click outside it throws away six filled fields without a word. Nothing is
  // stored until Save, so leaving with something typed asks first; an untouched panel still closes freely.
  const dirty = Boolean(typeCode.trim() || title.trim() || referenceNo.trim() || docDate || notes.trim() || files.length);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const requestClose = () => {
    if (dirty) { setConfirmDiscard(true); return; }
    onClose();
  };

  return (
    <>
    <Dialog
      title={t('archive.addTitle')}
      onClose={requestClose}
      actions={
        <>
          <Button variant="ghost" onClick={requestClose}>{t('common.cancel')}</Button>
          <Button disabled={!ready} loading={save.isPending} onClick={() => save.mutate()}>{t('common.save')}</Button>
        </>
      }
    >
      <Select label={t('common.factory')} value={siteId} onChange={(e) => setSiteId(e.target.value)}>
        {(profile?.sites ?? []).map((s) => (
          <option key={s.id} value={s.id}>{s.code} · {s.nameEn}</option>
        ))}
      </Select>
      <Input label={t('common.type')} value={typeCode} onChange={(e) => setTypeCode(e.target.value)} placeholder={t('archive.typePlaceholder')} maxLength={40} />
      {!bulk && !isZip && <Input label={t('archive.fieldTitle')} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />}
      <Input label={t('archive.reference')} value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} maxLength={80} />
      <DateField label={t('archive.docDate')} value={docDate} onChange={setDocDate} />
      <Textarea label={t('archive.notes')} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} rows={2} />
      <div>
        <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
          <Upload size={15} /> {t('archive.files')} ({files.length})
        </Button>
        <input
          ref={fileRef}
          type="file"
          multiple
          hidden
          onChange={(e) => { setFiles(Array.from(e.target.files ?? [])); e.target.value = ''; }}
        />
        {files.length > 0 && (
          <ul style={{ margin: 'var(--space-2) 0 0', padding: 0, listStyle: 'none', fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
            {files.map((f) => <li key={f.name}>{f.name} · {formatSize(f.size)}</li>)}
          </ul>
        )}
      </div>
      {isZip && <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t('archive.zipHint')}</p>}
      {report && (
        <div role="status" style={{ fontSize: 'var(--text-sm)' }}>
          <strong>{t('archive.importSummary', { created: report.created, duplicates: report.duplicates, failed: report.failed })}</strong>
          <ul style={{ margin: 'var(--space-1) 0 0', padding: 0, listStyle: 'none', color: 'var(--color-text-muted)' }}>
            {report.rows.filter((r) => r.status !== 'created').map((r) => (
              <li key={r.file}><bdi>{r.file}</bdi> · {r.status === 'duplicate' ? t('archive.importDuplicate') : r.error}</li>
            ))}
          </ul>
          {report.created > 0 && <Button variant="secondary" size="sm" onClick={onDone}>{t('common.close')}</Button>}
        </div>
      )}
      <label style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', fontSize: 'var(--text-sm)' }}>
        <input type="checkbox" checked={bulk} onChange={(e) => setBulk(e.target.checked)} />
        {t('archive.bulk')}
      </label>
      {bulk && <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t('archive.bulkHint')}</p>}
      </Dialog>
      {confirmDiscard && (
        <Dialog
          title={t('archive.discardTitle')}
          onClose={() => setConfirmDiscard(false)}
          actions={
            <>
              <Button variant="ghost" onClick={() => setConfirmDiscard(false)}>{t('archive.keepEditing')}</Button>
              <Button onClick={onClose}>{t('archive.discard')}</Button>
            </>
          }
        >
          <p style={{ margin: 0 }}>{t('archive.discardBody')}</p>
        </Dialog>
      )}
    </>
  );
}

function DetailDialog({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const { t } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const query = useQuery({ queryKey: ['archive-item', id], queryFn: () => queries.archiveItem(id) });

  const upload = useMutation({
    mutationFn: (file: File) => queries.archiveUpload(id, file),
    onSuccess: async () => { toast('success', t('archive.fileAdded')); await queryClient.invalidateQueries({ queryKey: ['archive-item', id] }); await queryClient.invalidateQueries({ queryKey: ['archive'] }); },
    onError: (e) => {
      const err = e as { status?: number };
      toast('error', err.status === 409 ? t('archive.duplicate') : apiError(e));
    },
  });
  const download = useMutation({
    mutationFn: (f: { id: string; fileName: string }) => downloadFile(`/archive/files/${f.id}/download`, f.fileName),
    onError: (e) => toast('error', apiError(e)),
  });
  const [linkNumber, setLinkNumber] = useState('');
  const link = useMutation({
    mutationFn: (number: string) => queries.archiveLink(id, number),
    onSuccess: async () => { setLinkNumber(''); toast('success', t('archive.linked')); await queryClient.invalidateQueries({ queryKey: ['archive-item', id] }); },
    onError: (e) => {
      const err = e as { status?: number };
      toast('error', err.status === 404 ? t('archive.linkNotFound') : err.status === 409 ? t('archive.linkExists') : apiError(e));
    },
  });
  const unlink = useMutation({
    mutationFn: (documentId: string) => queries.archiveUnlink(id, documentId),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['archive-item', id] }); },
    onError: (e) => toast('error', apiError(e)),
  });
  const remove = useMutation({
    mutationFn: () => queries.archiveDelete(id),
    onSuccess: () => { toast('success', t('archive.deleted')); onChanged(); },
    onError: (e) => toast('error', apiError(e)),
  });

  const item = query.data?.item;
  const files = query.data?.files ?? [];
  const links = query.data?.links ?? [];

  return (
    <Dialog
      title={item ? item.title : t('common.loading')}
      onClose={onClose}
      actions={
        <>
          {can('archiveDelete') && !confirmDelete && (
            <Button variant="ghost" onClick={() => setConfirmDelete(true)}><Trash2 size={15} /> {t('common.delete')}</Button>
          )}
          {confirmDelete && (
            <Button loading={remove.isPending} onClick={() => remove.mutate()}><Trash2 size={15} /> {t('common.confirm')}</Button>
          )}
          <Button variant="ghost" onClick={onClose}>{t('common.close')}</Button>
        </>
      }
    >
      {query.isLoading || !item ? (
        <SkeletonRows label={t('common.loading')} />
      ) : (
        <>
          <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
            {[item.siteCode, item.typeCode, <DateFieldValue key="d" value={item.docDate} />, item.referenceNo, item.createdByName]
              .filter(Boolean)
              .map((part, i) => (
                <span key={i}>{i > 0 ? ' · ' : ''}<bdi>{part}</bdi></span>
              ))}
          </p>
          {item.notes && <p style={{ margin: 0, fontSize: 'var(--text-sm)' }}>{item.notes}</p>}
          {confirmDelete && <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-danger)' }}>{t('archive.deleteConfirm')}</p>}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 'var(--text-sm)' }}>{t('archive.files')}</strong>
            {can('archiveUpload') && (
              <Button variant="secondary" size="sm" loading={upload.isPending} onClick={() => fileRef.current?.click()}>
                <Upload size={15} /> {t('archive.uploadMore')}
              </Button>
            )}
            <input
              ref={fileRef}
              type="file"
              hidden
              onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = ''; }}
            />
          </div>
          {files.length === 0 ? (
            <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t('attachments.empty')}</p>
          ) : (
            <ul className="archive-files">
              {files.map((f) => (
                <li key={f.id} className="archive-files__item">
                  <Paperclip size={16} aria-hidden />
                  <span className="archive-files__name">{f.fileName}</span>
                  <span className="archive-files__meta">
                    <bdi>{formatSize(f.byteSize)}</bdi> · <bdi>{f.uploadedByName}</bdi> · <DateText value={f.createdAt} withTime />
                  </span>
                  {can('files.download') && can('archive.download') && (
                    <Button variant="ghost" size="sm" aria-label={t('attachments.download')} loading={download.isPending && download.variables?.id === f.id} onClick={() => download.mutate(f)}>
                      <Download size={16} />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <strong style={{ fontSize: 'var(--text-sm)' }}>{t('archive.linkedDocs')}</strong>
          {links.length === 0 ? (
            <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t('archive.noLinks')}</p>
          ) : (
            <ul className="archive-files">
              {links.map((l) => (
                <li key={l.documentId} className="archive-files__item">
                  <Link2 size={16} aria-hidden />
                  <Link className="archive-files__name" style={{ whiteSpace: 'nowrap' }} to={`/documents/${l.documentId}`}>{l.number ?? l.summary}</Link>
                  <span className="archive-files__meta">{t(`docTypes.${l.typeCode}`, { defaultValue: l.typeCode })} · {l.summary}</span>
                  {can('archiveUpload') && (
                    <Button variant="ghost" size="sm" aria-label={t('archive.unlink')} loading={unlink.isPending && unlink.variables === l.documentId} onClick={() => unlink.mutate(l.documentId)}>
                      <Unlink size={16} />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {can('archiveUpload') && (
            <form
              style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'flex-end' }}
              onSubmit={(e) => { e.preventDefault(); if (linkNumber.trim()) link.mutate(linkNumber.trim()); }}
            >
              <div style={{ flex: 1 }}>
                <Input label={t('archive.linkPlaceholder')} aria-label={t('archive.linkPlaceholder')} placeholder="CDV-F1-2026-00001" value={linkNumber} onChange={(e) => setLinkNumber(e.target.value)} />
              </div>
              <Button type="submit" variant="secondary" loading={link.isPending} disabled={!linkNumber.trim()}>{t('archive.link')}</Button>
            </form>
          )}
        </>
      )}
    </Dialog>
  );
}
