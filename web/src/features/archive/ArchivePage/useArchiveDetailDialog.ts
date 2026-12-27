import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../../design-system/components';
import { downloadFile } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import { useAuth } from '../../../shared/auth/AuthContext';
import { useApiError } from '../../../shared/hooks/useApiError';

interface DetailUiState { confirmDelete: boolean; linkNumber: string }

/** Archive detail-dialog queries and mutations; DetailDialog only renders this model. */
export function useArchiveDetailDialog(id: string, onChanged: () => void) {
  const { t } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [ui, setUi] = useState<DetailUiState>({ confirmDelete: false, linkNumber: '' });
  const patch = (part: Partial<DetailUiState>) => setUi((prev) => ({ ...prev, ...part }));
  const query = useQuery({ queryKey: ['archive-item', id], queryFn: () => queries.archiveItem(id) });
  const invalidateItem = () => queryClient.invalidateQueries({ queryKey: ['archive-item', id] });

  const upload = useMutation({
    mutationFn: (file: File) => queries.archiveUpload(id, file),
    onSuccess: async () => { toast('success', t('archive.fileAdded')); await invalidateItem(); await queryClient.invalidateQueries({ queryKey: ['archive'] }); },
    onError: (e) => {
      const err = e as { status?: number };
      toast('error', err.status === 409 ? t('archive.duplicate') : apiError(e));
    },
  });
  const download = useMutation({
    mutationFn: (f: { id: string; fileName: string }) => downloadFile(`/archive/files/${f.id}/download`, f.fileName),
    onError: (e) => toast('error', apiError(e)),
  });
  const link = useMutation({
    mutationFn: (number: string) => queries.archiveLink(id, number),
    onSuccess: async () => { patch({ linkNumber: '' }); toast('success', t('archive.linked')); await invalidateItem(); },
    onError: (e) => {
      const err = e as { status?: number };
      toast('error', err.status === 404 ? t('archive.linkNotFound') : err.status === 409 ? t('archive.linkExists') : apiError(e));
    },
  });
  const unlink = useMutation({
    mutationFn: (documentId: string) => queries.archiveUnlink(id, documentId),
    onSuccess: async () => { await invalidateItem(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const remove = useMutation({
    mutationFn: () => queries.archiveDelete(id),
    onSuccess: () => { toast('success', t('archive.deleted')); onChanged(); },
    onError: (e) => toast('error', apiError(e)),
  });

  return {
    can, fileRef, ui, patch, query, upload, download, link, unlink, remove,
    item: query.data?.item, files: query.data?.files ?? [], links: query.data?.links ?? [],
  };
}

export type ArchiveDetailModel = ReturnType<typeof useArchiveDetailDialog>;
