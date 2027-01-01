import { useEffect } from 'react';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import type { CycleCanvas } from '../../../shared/api/types';
import { useApiError, useFieldErrors } from '../../../shared/hooks/useApiError';
import { saveRefusal, type SaveRefusal } from './canvasRefusalFields';
import type { Board } from '.././CanvasBoard';
import { toBoard } from './ToBoard';

interface CyclesEditorView { board: Board | null; dirty: boolean; loadedId: string | null; saveError: SaveRefusal | null }
const INITIAL_CYCLES_EDITOR: CyclesEditorView = { board: null, dirty: false, loadedId: null, saveError: null };

export function useCyclesEditor(active: CycleCanvas | undefined) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const { state, patch, setter } = useViewModelState(INITIAL_CYCLES_EDITOR);
  const { board, dirty, loadedId, saveError } = state;
  const setBoard = setter('board'); const setDirty = setter('dirty');
  // A refusal points at a stage by its position in the list that was sent; the board has moved on
  // since, so the position is read back on the same board before it is forgotten.
  const setSaveError = setter('saveError');
  useEffect(() => {
    if (!active || active.id === loadedId) return;
    patch({ board: toBoard(active), dirty: false, loadedId: active.id, saveError: null });
  }, [active, loadedId, patch]);
  const save = useMutation({
    mutationFn: () => queries.saveCycleCanvas(active!.id, board!.nodes, board!.edges),
    onSuccess: async (saved) => {
      // The save stores a draft: say so, because nothing reaches live papers until it is published.
      toast('success', t('canvas.savedDraft')); setBoard(toBoard(saved)); setDirty(false); setSaveError(null);
      await queryClient.invalidateQueries({ queryKey: ['cycles'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-doc-types'] });
    },
    onError: (e) => {
      // The sentences land on the field that was refused; the banner says the save did not happen.
      setSaveError(saveRefusal(fieldErrors(e), (index) => board?.nodes[index]?.id));
      toast('error', apiError(e));
    },
  });
  const clearSaveError = () => setSaveError(null);
  return { board, setBoard, dirty, setDirty, save, saveError, clearSaveError };
}
