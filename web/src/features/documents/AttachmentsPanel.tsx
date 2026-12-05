import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Paperclip, Upload } from 'lucide-react';
import { Button, Card, EmptyState, SkeletonRows, useToast } from '../../design-system/components';
import { useAuth } from '../../shared/auth/AuthContext';
import { downloadFile, uploadFile } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { AttachmentItem } from '../../shared/api/types';
import { useApiError } from '../../shared/hooks/useApiError';
import { formatDateTime } from '../../shared/format';
import './AttachmentsPanel.css';

const formatSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export function AttachmentsPanel({ documentId, lang }: { documentId: string; lang: string }) {
  const { t } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const query = useQuery({ queryKey: ['attachments', documentId], queryFn: () => queries.attachments(documentId) });

  const upload = useMutation({
    mutationFn: (file: File) => uploadFile<AttachmentItem>(`/documents/${documentId}/attachments`, file),
    onSuccess: async () => {
      toast('success', t('attachments.uploaded'));
      await queryClient.invalidateQueries({ queryKey: ['attachments', documentId] });
    },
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
            <Button variant="secondary" size="sm" loading={upload.isPending} onClick={() => inputRef.current?.click()}>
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
            if (file) upload.mutate(file);
            e.target.value = '';
          }}
        />
      </div>
      {items.length === 0 ? (
        <EmptyState title={t('attachments.empty')} />
      ) : (
        <ul className="attachment-list">
          {items.map((a) => (
            <li key={a.id} className="attachment-list__item">
              <Paperclip size={16} aria-hidden />
              <span className="attachment-list__name">{a.fileName}</span>
              <span className="attachment-list__meta">
                {formatSize(a.byteSize)} · {a.uploadedByName} · {formatDateTime(a.createdAt, lang)}
              </span>
              {can('files.download') && (
                <Button variant="ghost" size="sm" aria-label={t('attachments.download')} loading={download.isPending && download.variables?.id === a.id} onClick={() => download.mutate(a)}>
                  <Download size={16} />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
