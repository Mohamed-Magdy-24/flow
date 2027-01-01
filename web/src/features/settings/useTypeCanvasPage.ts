import { useEffect } from 'react';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import type { CanvasNode } from '../../shared/api/types';
import { useApiError, useFieldErrors } from '../../shared/hooks/useApiError';
import { saveRefusal, type SaveRefusal } from './CyclesPage/canvasRefusalFields';
import type { Board } from './CanvasBoard';
import type { FieldDraft } from './TypeCanvasFields';

interface TypeCanvasView { board: Board | null; dirty: boolean; saveError: SaveRefusal | null }
const INITIAL_TYPE_CANVAS: TypeCanvasView = { board: null, dirty: false, saveError: null };

export function useTypeCanvasPage() {
  const { t, i18n } = useTranslation();
  const { id = '' } = useParams();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const types = useQuery({ queryKey: ['admin-doc-types'], queryFn: queries.adminDocTypes });
  const cycles = useQuery({ queryKey: ['cycles'], queryFn: queries.adminCycles });
  const canvas = useQuery({ queryKey: ['type-canvas', id], queryFn: () => queries.typeCanvas(id), enabled: Boolean(id) });
  const { state, patch, setter } = useViewModelState(INITIAL_TYPE_CANVAS);
  const { board, dirty, saveError } = state;
  const setBoard = setter('board'); const setDirty = setter('dirty'); const setSaveError = setter('saveError');
  useEffect(() => {
    if (canvas.data) {
      patch({ board: { nodes: canvas.data.nodes, edges: canvas.data.edges }, dirty: false, saveError: null });
    }
  }, [canvas.data, patch]);
  const save = useMutation({
    mutationFn: () => queries.saveTypeCanvas(id, board!.nodes, board!.edges),
    onSuccess: async (saved) => {
      toast('success', t('canvas.saved'));
      setBoard({ nodes: saved.nodes, edges: saved.edges });
      setDirty(false);
      setSaveError(null);
      await queryClient.invalidateQueries({ queryKey: ['type-canvas', id] });
      await queryClient.invalidateQueries({ queryKey: ['admin-doc-types'] });
      await queryClient.invalidateQueries({ queryKey: ['types'] });
    },
    onError: (error) => {
      // The sentences land on the field of the paper that was refused; the banner says the save did not happen.
      setSaveError(saveRefusal(fieldErrors(error), (index) => board?.nodes[index]?.id));
      toast('error', apiError(error));
    },
  });
  const update = (node: CanvasNode, patch: Partial<CanvasNode>) => {
    setBoard((current) => current
      ? { nodes: current.nodes.map((item) => item.id === node.id ? { ...item, ...patch } : item), edges: current.edges }
      : current);
    setDirty(true);
    setSaveError(null);
  };
  const setFields = (node: CanvasNode, fields: FieldDraft[]) =>
    update(node, { config: { ...node.config, fields } });
  const docType = types.data?.items.find((item) => item.id === id);
  const cycleList = cycles.data?.items ?? [];
  return {
    t, i18n, id, toast, types, cycles, canvas, board, setBoard, dirty,
    setDirty, save, update, setFields, docType, cycleList, saveError, clearSaveError: () => setSaveError(null),
  };
}
