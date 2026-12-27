import { useEffect } from 'react';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../../design-system/components';
import { api } from '../../../shared/api/client';
import type { Canvas, CycleCanvas } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';
import type { Board } from '.././CanvasBoard';
import { toBoard } from './ToBoard';

interface CyclesEditorView { board: Board | null; dirty: boolean; loadedId: string | null }
const INITIAL_CYCLES_EDITOR: CyclesEditorView = { board: null, dirty: false, loadedId: null };

export function useCyclesEditor(active: CycleCanvas | undefined) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const { state, patch, setter } = useViewModelState(INITIAL_CYCLES_EDITOR);
  const { board, dirty, loadedId } = state;
  const setBoard = setter('board'); const setDirty = setter('dirty');
  useEffect(() => {
    if (!active || active.id === loadedId) return;
    patch({ board: toBoard(active), dirty: false, loadedId: active.id });
  }, [active, loadedId, patch]);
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
