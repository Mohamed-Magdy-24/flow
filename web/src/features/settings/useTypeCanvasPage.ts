import { useEffect } from 'react';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { useToast } from '../../design-system/components';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { Canvas, CanvasNode, CycleCanvas } from '../../shared/api/types';
import { useApiError } from '../../shared/hooks/useApiError';
import type { Board } from './CanvasBoard';
import type { FieldDraft } from './TypeCanvasFields';

interface TypeCanvasView { board: Board | null; dirty: boolean }
const INITIAL_TYPE_CANVAS: TypeCanvasView = { board: null, dirty: false };

export function useTypeCanvasPage() {
  const { t, i18n } = useTranslation();
  const { id = '' } = useParams();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const types = useQuery({ queryKey: ['admin-doc-types'], queryFn: queries.adminDocTypes });
  const cycles = useQuery({ queryKey: ['cycles'], queryFn: () => api<{ items: CycleCanvas[] }>('/admin/cycles') });
  const canvas = useQuery({ queryKey: ['type-canvas', id], queryFn: () => api<Canvas>(`/admin/document-types/${id}/canvas`), enabled: Boolean(id) });
  const { state, patch, setter } = useViewModelState(INITIAL_TYPE_CANVAS);
  const { board, dirty } = state;
  const setBoard = setter('board'); const setDirty = setter('dirty');
  useEffect(() => {
    if (canvas.data) {
      patch({ board: { nodes: canvas.data.nodes, edges: canvas.data.edges }, dirty: false });
    }
  }, [canvas.data, patch]);
  const save = useMutation({
    mutationFn: () => api<Canvas>(`/admin/document-types/${id}/canvas`, { method: 'PUT', body: { nodes: board!.nodes, edges: board!.edges } }),
    onSuccess: async (saved) => {
      toast('success', t('canvas.saved'));
      setBoard({ nodes: saved.nodes, edges: saved.edges });
      setDirty(false);
      await queryClient.invalidateQueries({ queryKey: ['type-canvas', id] });
      await queryClient.invalidateQueries({ queryKey: ['admin-doc-types'] });
      await queryClient.invalidateQueries({ queryKey: ['types'] });
    },
    onError: (error) => toast('error', apiError(error)),
  });
  const update = (node: CanvasNode, patch: Partial<CanvasNode>) => {
    setBoard((current) => current
      ? { nodes: current.nodes.map((item) => item.id === node.id ? { ...item, ...patch } : item), edges: current.edges }
      : current);
    setDirty(true);
  };
  const setFields = (node: CanvasNode, fields: FieldDraft[]) =>
    update(node, { config: { ...node.config, fields } });
  const docType = types.data?.items.find((item) => item.id === id);
  const cycleList = cycles.data?.items ?? [];
  return {
    t, i18n, id, toast, types, cycles, canvas, board, setBoard, dirty,
    setDirty, save, update, setFields, docType, cycleList,
  };
}
