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

export function DetailDialog({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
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
