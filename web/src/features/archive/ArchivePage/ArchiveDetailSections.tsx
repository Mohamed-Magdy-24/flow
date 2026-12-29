import { Download, Link2, Paperclip, Unlink, Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button, Input } from '../../../design-system/components';
import { DateText } from '../../../shared/DateText';
import { formatSize } from './formatSize';
import type { ArchiveDetailModel } from './useArchiveDetailDialog';

export function ArchiveDetailFiles({ model }: { model: ArchiveDetailModel }) {
  const { t } = useTranslation();
  const { can, files, upload, download, fileRef } = model;
  return <>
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
  </>;
}

export function ArchiveDetailLinks({ model }: { model: ArchiveDetailModel }) {
  const { t } = useTranslation();
  const { can, links, unlink, link, ui, patch } = model;
  return <>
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
        onSubmit={(e) => { e.preventDefault(); if (ui.linkNumber.trim()) link.mutate(ui.linkNumber.trim()); }}
      >
        <div style={{ flex: 1 }}>
          <Input label={t('archive.linkPlaceholder')} required aria-label={t('archive.linkPlaceholder')} placeholder="CDV-F1-2026-00001" value={ui.linkNumber} onChange={(e) => patch({ linkNumber: e.target.value })} />
        </div>
        <Button type="submit" variant="secondary" loading={link.isPending} disabled={!ui.linkNumber.trim()}>{t('archive.link')}</Button>
      </form>
    )}
  </>;
}
