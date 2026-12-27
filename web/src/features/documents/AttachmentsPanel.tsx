import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Paperclip, Upload } from 'lucide-react';
import { Button, Card, EmptyState, SkeletonRows, useToast } from '../../design-system/components';
import { useAuth } from '../../shared/auth/AuthContext';
import { downloadFile, uploadFile } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { AttachmentItem, AttachmentSlot } from '../../shared/api/types';
import { useApiError } from '../../shared/hooks/useApiError';
import { DateText } from '../../shared/DateText';
const formatSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
export function AttachmentsPanel({ documentId, slots = [] }: { documentId: string; slots?: AttachmentSlot[] }) { const { t } = useTranslation(); const { can } = useAuth(); const toast = useToast(); const apiError = useApiError(); const queryClient = useQueryClient(); const inputRef = useRef<HTMLInputElement>(null); const slotRef = useRef<string | null>(null); const pickFor = (slot: string | null) => { slotRef.current = slot; inputRef.current?.click(); }; const query = useQuery({ queryKey: ['attachments', documentId], queryFn: () => queries.attachments(documentId) }); const upload = useMutation({ mutationFn: ({ file, slot }: { file: File; slot: string | null }) => uploadFile<AttachmentItem>(`/documents/${documentId}/attachments${slot ? `?slot=${encodeURIComponent(slot)}` : ''}`, file), onSuccess: async () => { toast('success', t('attachments.uploaded')); await queryClient.invalidateQueries({ queryKey: ['attachments', documentId] }); },
    onError: (err) => toast('error', apiError(err)),
  });
  const download = useMutation({
    mutationFn: (a: AttachmentItem) => downloadFile(`/attachments/${a.id}/download`, a.fileName),
    onError: (err) => toast('error', apiError(err)),
  });
  if (query.isLoading) return <SkeletonRows label={t('common.loading')} />;
  const items = query.data?.items ?? [];
  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
        <h3 className="card__title" style={{ margin: 0 }}>{t('detail.tabs.attachments')}</h3>
        <span style={{ display: 'flex', gap: 'var(--space-2)' }}>
          {can('files.downloadBulk') && can('files.download') && items.length > 0 && (
            <Button variant="secondary" size="sm" onClick={() => void downloadFile(`/documents/${documentId}/attachments.zip`, `${documentId}.zip`).catch((e) => toast('error', apiError(e)))}>
              <Download size={16} /> {t('granular.downloadAll')}
            </Button>
          )}
          {can('files.upload') && (
            <Button variant="secondary" size="sm" loading={upload.isPending} onClick={() => pickFor(null)}>
              <Upload size={16} /> {t('attachments.upload')}
            </Button>
          )}
        </span>
        <input
          ref={inputRef}
          type="file"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) upload.mutate({ file, slot: slotRef.current });
            e.target.value = '';
          }}
        />
      </div>
      <AttachmentSlots slots={slots} items={items} canUpload={can('files.upload')} uploading={upload.isPending} onPick={pickFor} />
      <AttachmentList items={items} canDownload={can('files.download')} downloadingId={download.isPending ? download.variables?.id : undefined} onDownload={(a) => download.mutate(a)} />
    </Card>
  );
}

function AttachmentSlots({ slots, items, canUpload, uploading, onPick }: {
  slots: AttachmentSlot[]; items: AttachmentItem[]; canUpload: boolean; uploading: boolean; onPick: (slot: string) => void;
}) {
  const { t, i18n } = useTranslation();
  if (slots.length === 0) return null;
  return (
    <ul className="attachment-list" style={{ marginBottom: 'var(--space-4)' }}>
      {slots.map((slot) => {
        const filled = items.some((a) => a.slotKey === slot.key);
        return (
          <li key={slot.key} className="attachment-list__item">
            <Paperclip size={16} aria-hidden />
            <span className="attachment-list__name">{i18n.language === 'ar' ? slot.nameAr : slot.nameEn}</span>
            <span className="attachment-list__meta">
              {slot.required ? t('attachments.slotRequired') : t('attachments.slotOptional')} · {filled ? t('attachments.slotFilled') : t('attachments.slotMissing')}
            </span>
            {canUpload && (
              <Button variant="secondary" size="sm" loading={uploading} onClick={() => onPick(slot.key)}>
                <Upload size={14} /> {t('attachments.uploadToSlot')}
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function AttachmentList({ items, canDownload, downloadingId, onDownload }: {
  items: AttachmentItem[]; canDownload: boolean; downloadingId?: string; onDownload: (item: AttachmentItem) => void;
}) {
  const { t } = useTranslation();
  if (items.length === 0) return <EmptyState title={t('attachments.empty')} />;
  return (
    <ul className="attachment-list">
      {items.map((a) => (
        <li key={a.id} className="attachment-list__item">
          <Paperclip size={16} aria-hidden />
          <span className="attachment-list__name">{a.fileName}</span>
          <span className="attachment-list__meta">
            {formatSize(a.byteSize)} · {a.uploadedByName} · <DateText value={a.createdAt} withTime />
          </span>
          {canDownload && (
            <Button variant="ghost" size="sm" aria-label={t('attachments.download')} loading={downloadingId === a.id} onClick={() => onDownload(a)}>
              <Download size={16} />
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
