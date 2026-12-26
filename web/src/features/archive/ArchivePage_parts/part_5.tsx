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
import { formatSize } from './part_0';
import { ImportReport } from './part_3';
import { ImportNothing } from './part_4';

export function AddDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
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
