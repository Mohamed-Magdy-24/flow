import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, QueryError, SkeletonRows, useToast } from '../../../../design-system/components';
import { PageHeader } from '../../../../layout/PageHeader';
import { api } from '../../../../shared/api/client';
import { queries } from '../../../../shared/api/queries';
import { WorkflowStatus } from '../../../../shared/api/types';
import { useAuth } from '../../../../shared/auth/AuthContext';
import { CanvasBoard, type BoardNode } from '../../CanvasBoard';
import { AutomationTabs } from '.././AutomationTabs';
import '.././automation.css';
import { KINDS } from './workflowNodeCatalog';
import { SIDES } from './workflowNodeCatalog';
import { useWorkflowEditor } from './useWorkflowEditor';
import { WorkflowInspector } from './WorkflowInspector';

export function WorkflowCanvasPage() {
  const { id = '' } = useParams();
  const { t, i18n } = useTranslation();
  const { can, profile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const ar = i18n.language === 'ar';
  const allowed = can('admin.automations');
  const detail = useQuery({ queryKey: ['automation-workflow', id], queryFn: () => queries.automationWorkflow(id), enabled: allowed && id !== '' });
  const types = useQuery({ queryKey: ['types'], queryFn: queries.types, enabled: allowed });
  const directory = useQuery({ queryKey: ['directory'], queryFn: () => api<{ items: { id: string; fullName: string }[] }>('/directory'), enabled: allowed });
  const people = directory.data?.items ?? [];
  const roles = profile?.catalog?.roles ?? [];
  const editor = useWorkflowEditor(id, detail.data);
  const fieldOptions = useMemo(() => {
    const keys = new Set<string>();
    for (const type of types.data?.items ?? []) for (const field of type.formSchema.fields) keys.add(field.key);
    return [...keys];
  }, [types.data]);
  const updateNode = (node: BoardNode, patch: Partial<BoardNode>) => editor.setBoard((b) => ({ ...b, nodes: b.nodes.map((n) => (n.id === node.id ? { ...n, ...patch } : n)) }));
  const setConfig = (node: BoardNode, patch: {[key: string]: unknown}) => updateNode(node, { config: { ...node.config, ...patch } });
  if (!allowed) return <EmptyState title={t('settings.noAccess')} />;
  if (detail.isLoading || !editor.loaded) return <SkeletonRows label={t('common.loading')} rows={6} />;
  if (detail.isError || !detail.data) return <QueryError onRetry={() => { void detail.refetch(); }} />;
  const live = editor.published && editor.published.definition?.nodes.length > 0 ? editor.published : null;
  const name = ar ? detail.data.nameAr : detail.data.nameEn;
  const issueFor = (nodeId: string) => editor.issues.find((issue) => issue.nodeId === nodeId);
  return (
    <>
      <PageHeader title={name} subtitle={t('automation.canvas.subtitle')} />
      <AutomationTabs active="workflows" />
      <div className="automation__canvasHead">
        <Badge tone={detail.data.status === WorkflowStatus.Live ? 'success' : detail.data.status === WorkflowStatus.Paused ? 'warning' : 'neutral'}>{t(`automation.workflows.state.${detail.data.status}`)}</Badge>
        <span className="automation__hint">{live ? t('automation.canvas.onVersion', { version: live.versionNo }) : t('automation.canvas.neverPublished')}{editor.draft ? ` · ${t('automation.canvas.draftOpen', { version: editor.draft.versionNo })}` : ''}</span>
        <span className="automation__grow" />
        <Button variant="secondary" onClick={() => editor.save.mutate()} disabled={editor.save.isPending}>{t('automation.canvas.saveDraft')}</Button>
        <Button onClick={() => editor.publish.mutate()} disabled={editor.publish.isPending}>{t('automation.canvas.publish')}</Button>
        <Button variant="ghost" onClick={() => navigate('/settings/automation/workflows')}>{t('common.back')}</Button>
      </div>
      {editor.issues.length > 0 && <Card title={t('automation.canvas.refusals')}><ul className="automation__issues">{editor.issues.map((issue, index) => <li key={`${issue.code}-${index}`}><strong>{issue.nodeId ? editor.labels[issue.nodeId]?.[ar ? 'ar' : 'en'] ?? issue.nodeId : t('automation.canvas.wholeWorkflow')}</strong>{': '}{t(`errors.detail.${issue.code}`, { defaultValue: issue.code })}</li>)}</ul></Card>}
      <div className="automation__canvas">
        <CanvasBoard board={editor.board} kinds={[...KINDS]} sideKinds={SIDES} onChange={editor.setBoard}
          inspector={(node) => <WorkflowInspector node={node} labels={editor.labels} setLabels={editor.setLabels} types={types} people={people} roles={roles} ar={ar} fieldOptions={fieldOptions} t={t} updateNode={updateNode} setConfig={setConfig} />}
          kindLabel={(kind) => t(`automation.canvas.kind.${kind}`)}
          labelOf={(node) => editor.labels[node.id]?.[ar ? 'ar' : 'en'] || t(`automation.canvas.kind.${node.kind}`)}
          ownerLabel={() => null}
          nodeNote={(node) => issueFor(node.id) ? t('automation.canvas.needsAttention') : null}
          onRefuse={(message) => toast('error', message)} />
      </div>
    </>
  );
}
