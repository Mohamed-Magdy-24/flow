import { Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, Input, Select, Textarea } from '../../../design-system/components';
import { DateField } from '../../../shared/DateField';
import { archiveImportRowViews } from './archiveImportReport';
import { formatSize } from './formatSize';
import type { ImportReport } from './ImportReport';
import { useArchiveAddDialog } from './useArchiveAddDialog';

function ArchiveFilePicker({ files, inputRef, onPick, onFiles }: {
  files: File[];
  inputRef: (instance: HTMLInputElement | null) => void;
  onPick: () => void;
  onFiles: (files: File[]) => void;
}) {
  const { t } = useTranslation();
  return <div>
    <Button variant="secondary" size="sm" onClick={onPick}>
      <Upload size={15} /> {t('archive.files')} ({files.length})
    </Button>
    <input
      ref={inputRef}
      type="file"
      multiple
      hidden
      onChange={(e) => { onFiles(Array.from(e.target.files ?? [])); e.target.value = ''; }}
    />
    {files.length > 0 && (
      <ul style={{ margin: 'var(--space-2) 0 0', padding: 0, listStyle: 'none', fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
        {files.map((f) => <li key={f.name}>{f.name} · {formatSize(f.size)}</li>)}
      </ul>
    )}
  </div>;
}

function ArchiveImportReportView({ report, onDone }: { report: ImportReport; onDone: () => void }) {
  const { t } = useTranslation();
  return <div role="status" style={{ fontSize: 'var(--text-sm)' }}>
    <strong>{t('archive.importSummary', { created: report.created, duplicates: report.duplicates, failed: report.failed })}</strong>
    <ul style={{ margin: 'var(--space-1) 0 0', padding: 0, listStyle: 'none', color: 'var(--color-text-muted)' }}>
      {archiveImportRowViews(report).map((row) => (
        <li key={row.file}><bdi>{row.file}</bdi> · {row.isDuplicate ? t('archive.importDuplicate') : row.error}</li>
      ))}
    </ul>
    {report.created > 0 && <Button variant="secondary" size="sm" onClick={onDone}>{t('common.close')}</Button>}
  </div>;
}

export function AddDialog({ onClose, onDone }: { onClose: () => void; onDone: (createdSiteId?: string) => void }) {
  const { t } = useTranslation();
  const model = useArchiveAddDialog(onClose, onDone);
  const { form, patch, isZip } = model;
  return (
    <>
    <Dialog
      title={t('archive.addTitle')}
      onClose={model.requestClose}
      actions={
        <>
          <Button variant="ghost" onClick={model.requestClose}>{t('common.cancel')}</Button>
          <Button disabled={!model.ready} loading={model.save.isPending} onClick={() => model.save.mutate()}>{t('common.save')}</Button>
        </>
      }
    >
      <Select label={t('common.factory')} required value={form.siteId} onChange={(e) => patch({ siteId: e.target.value })} error={model.saveFields.siteId}>
        {(model.profile?.sites ?? []).map((s) => (
          <option key={s.id} value={s.id}>{s.code} · {s.nameEn}</option>
        ))}
      </Select>
      <Input label={t('common.type')} value={form.typeCode} onChange={(e) => patch({ typeCode: e.target.value })} placeholder={t('archive.typePlaceholder')} maxLength={40} required error={model.saveFields.typeCode} />
      {!form.bulk && !isZip && <Input label={t('archive.fieldTitle')} value={form.title} onChange={(e) => patch({ title: e.target.value })} maxLength={200} required error={model.saveFields.title} />}
      <Input label={t('archive.reference')} value={form.referenceNo} onChange={(e) => patch({ referenceNo: e.target.value })} maxLength={80} optional error={model.saveFields.referenceNo} />
      <DateField label={t('archive.docDate')} value={form.docDate} onChange={(docDate) => patch({ docDate })} required />
      <Textarea label={t('archive.notes')} value={form.notes} onChange={(e) => patch({ notes: e.target.value })} maxLength={2000} rows={2} optional />
      <ArchiveFilePicker files={form.files} inputRef={(instance) => { model.fileRef.current = instance; }} onPick={() => model.fileRef.current?.click()} onFiles={(files) => patch({ files })} />
      {isZip && <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t('archive.zipHint')}</p>}
      {form.report && <ArchiveImportReportView report={form.report} onDone={onDone} />}
      <label style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', fontSize: 'var(--text-sm)' }}>
        <input type="checkbox" checked={form.bulk} onChange={(e) => patch({ bulk: e.target.checked })} />
        {t('archive.bulk')}
      </label>
      {form.bulk && <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t('archive.bulkHint')}</p>}
      </Dialog>
      {form.confirmDiscard && (
        <Dialog
          title={t('archive.discardTitle')}
          onClose={() => patch({ confirmDiscard: false })}
          actions={
            <>
              <Button variant="ghost" onClick={() => patch({ confirmDiscard: false })}>{t('archive.keepEditing')}</Button>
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
