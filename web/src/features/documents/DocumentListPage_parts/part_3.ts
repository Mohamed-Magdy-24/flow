import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SavedFilter } from '../../../shared/api/types';
import { queries } from '../../../shared/api/queries';
import { useApiError } from '../../../shared/hooks/useApiError';
import { useToast } from '../../../design-system/components';

export const FILTER_KEYS = ['q', 'status', 'type', 'sort', 'createdFrom', 'createdTo', 'amountMin', 'amountMax', 'currency', 'creatorId', 'handlerId', 'siteId'] as const;

export function currentFilterParams(params: URLSearchParams): SavedFilter['params'] {
  const out: {[key: string]: string} = {};
  for (const key of FILTER_KEYS) {
    const value = params.get(key);
    if (value) out[key] = value;
  }
  return out;
}

export function useSavedFilterActions(managedSaved?: SavedFilter) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const [saveOpen, setSaveOpen] = useState(false);
  const [filterName, setFilterName] = useState('');
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameName, setRenameName] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [shareKind, setShareKind] = useState<'user' | 'role' | 'site'>('user');
  const [shareTarget, setShareTarget] = useState('');
  const invalidateSaved = () => queryClient.invalidateQueries({ queryKey: ['saved-filters'] });
  const saveMut = useMutation({
    mutationFn: (params: SavedFilter['params']) => queries.savedFilterCreate(filterName.trim(), params),
    onSuccess: async () => {
      setSaveOpen(false); setFilterName(''); toast('success', t('documents.filterSaved'));
      await invalidateSaved();
    },
    onError: (error) => toast('error', apiError(error)),
  });
  const delMut = useMutation({
    mutationFn: (id: string) => queries.savedFilterRemove(id),
    onSuccess: async () => { toast('success', t('documents.filterDeleted')); await invalidateSaved(); },
    onError: (error) => toast('error', apiError(error)),
  });
  const updateMut = useMutation({
    mutationFn: (body: { name?: string; params?: SavedFilter['params'] }) => queries.savedFilterUpdate(managedSaved!.id, body),
    onSuccess: async () => {
      setRenameOpen(false); toast('success', t('documents.filterUpdated')); await invalidateSaved();
    },
    onError: (error) => toast('error', apiError(error)),
  });
  const shareMut = useMutation({
    mutationFn: () => queries.savedFilterShare(managedSaved!.id, {
      subjectKind: shareKind,
      ...(shareKind === 'user' ? { userId: shareTarget } : shareKind === 'role' ? { role: shareTarget } : { siteId: shareTarget }),
    }),
    onSuccess: async () => {
      setShareTarget(''); toast('success', t('documents.filterShared')); await invalidateSaved();
    },
    onError: (error) => toast('error', apiError(error)),
  });
  const unshareMut = useMutation({
    mutationFn: (shareId: string) => queries.savedFilterUnshare(managedSaved!.id, shareId),
    onSuccess: async () => { toast('success', t('documents.filterUnshared')); await invalidateSaved(); },
    onError: (error) => toast('error', apiError(error)),
  });
  return {
    saveOpen, setSaveOpen, filterName, setFilterName, renameOpen, setRenameOpen, renameName, setRenameName,
    shareOpen, setShareOpen, shareKind, setShareKind, shareTarget, setShareTarget,
    saveMut, delMut, updateMut, shareMut, unshareMut,
  };
}
