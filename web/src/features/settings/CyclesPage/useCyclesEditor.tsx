import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../../design-system/components';
import { api } from '../../../shared/api/client';
import type { Canvas, CycleCanvas } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';
import type { Board } from '.././CanvasBoard';
import { toBoard } from './ToBoard';

export function useCyclesEditor(active: CycleCanvas | undefined) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const [board, setBoard] = useState<Board | null>(null);
  const [dirty, setDirty] = useState(false);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  useEffect(() => {
    if (!active || active.id === loadedId) return;
    setBoard(toBoard(active)); setDirty(false); setLoadedId(active.id);
  }, [active, loadedId]);
  const save = useMutation({
    mutationFn: () => api<Canvas>(`/admin/cycles/${active!.id}`, { method: 'PUT', body: { nodes: board!.nodes, edges: board!.edges } }),
    onSuccess: async (saved) => {
      toast('success', t('canvas.saved')); setBoard(toBoard(saved)); setDirty(false);
      await queryClient.invalidateQueries({ queryKey: ['cycles'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-doc-types'] });
    },
    onError: (e) => toast('error', apiError(e)),
  });
  return { board, setBoard, dirty, setDirty, save };
}
