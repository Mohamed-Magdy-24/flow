import { type AutomationWorkflowDetail, type AutomationDefinition, type AutomationDefinitionEdge, type AutomationDefinitionNode } from '../../../../shared/api/types';
import { type PayloadDto } from '../../../../shared/payload';
import { useEffect } from 'react';
import { useViewModelState } from '../../../../shared/hooks/useViewModelState';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../../../design-system/components';
import { ApiError } from '../../../../shared/api/client';
import { queries } from '../../../../shared/api/queries';
import { useApiError } from '../../../../shared/hooks/useApiError';
import { type Board } from '../../CanvasBoard';
import { type Issue } from './Issue';

/** Node labels by node id, in both languages. */
type NodeLabels = { [nodeId: string]: { en: string; ar: string } };
interface WorkflowEditorView { board: Board; labels: NodeLabels; issues: Issue[]; loaded: boolean }

export function useWorkflowEditor(id: string, detail: AutomationWorkflowDetail | undefined) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const { state, setter } = useViewModelState<WorkflowEditorView>(() => ({
    board: { nodes: [], edges: [] }, labels: {}, issues: [], loaded: false,
  }));
  const { board, labels, issues, loaded } = state;
  const setBoard = setter('board'); const setLabels = setter('labels');
  const setIssues = setter('issues'); const setLoaded = setter('loaded');
  const published = detail?.current ?? null;
  const draft = detail?.draft ?? null;
  const source = draft ?? published;
  useEffect(() => {
    if (loaded || !detail) return;
    const definition = source?.definition;
    if (!definition) { setBoard({ nodes: [], edges: [] }); setLoaded(true); return; }
    const nextLabels: NodeLabels = {};
    for (const node of definition.nodes) nextLabels[node.id] = { en: node.labelEn, ar: node.labelAr };
    setLabels(nextLabels);
    setBoard({
      nodes: definition.nodes.map((node: PayloadDto) => ({ id: node.id, kind: node.kind, label: node.labelEn, icon: node.kind, posX: node.x, posY: node.y, ownerKind: 'none', ownerUserId: null, ownerRole: null, stepNo: null, config: node.config, condition: null })),
      edges: definition.edges.map((edge: PayloadDto) => ({ from: edge.from, to: edge.to, branch: edge.when ?? null })),
    });
    setLoaded(true);
  }, [detail, loaded, source, setBoard, setLabels, setLoaded]);
  const toDefinition = (): AutomationDefinition => ({
    version: 1,
    nodes: board.nodes.map<AutomationDefinitionNode>((node) => ({ id: node.id, kind: node.kind as AutomationDefinitionNode['kind'], labelEn: labels[node.id]?.en ?? node.label, labelAr: labels[node.id]?.ar ?? node.label, x: node.posX, y: node.posY, config: node.config })),
    edges: board.edges.map<AutomationDefinitionEdge>((edge) => ({ from: edge.from, to: edge.to, when: (edge.branch ?? null) as AutomationDefinitionEdge['when'] })),
  });
  const applyIssues = (e: unknown) => {
    if (e instanceof ApiError && e.fields) {
      const parsed = Object.entries(e.fields).filter(([key]) => key.startsWith('definition.')).map(([, value]) => {
        const [code = 'definition_invalid', nodeId] = value.split('@'); return { code, ...(nodeId ? { nodeId } : {}) };
      });
      if (parsed.length > 0) setIssues(parsed);
    }
  };
  const save = useMutation({
    mutationFn: () => queries.saveAutomationDefinition(id, toDefinition()),
    onSuccess: async (result) => { const warnings: Issue[] = (result.warnings ?? []).map((warning) => ({ ...warning, severity: 'warning' as const })); setIssues([...result.issues, ...warnings]); toast(result.issues.length === 0 ? 'success' : 'error', result.issues.length === 0 ? t('canvas.saved') : t('automation.canvas.refusedCount', { count: result.issues.length })); await queryClient.invalidateQueries({ queryKey: ['automation-workflow', id] }); },
    onError: (e) => { applyIssues(e); toast('error', apiError(e)); },
  });
  const publish = useMutation({
    mutationFn: async () => { const saved = await queries.saveAutomationDefinition(id, toDefinition()); return queries.publishAutomationWorkflow(id, saved.versionId); },
    onSuccess: async (result) => { setIssues([]); toast('success', t('automation.canvas.publishedVersion', { version: result.versionNo })); await queryClient.invalidateQueries({ queryKey: ['automation-workflow', id] }); await queryClient.invalidateQueries({ queryKey: ['automation-workflows'] }); },
    onError: (e) => { applyIssues(e); toast('error', apiError(e)); },
  });
  return { board, setBoard, labels, setLabels, issues, setIssues, loaded, published, draft, save, publish };
}
