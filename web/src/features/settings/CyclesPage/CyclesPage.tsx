import { useQuery } from '@tanstack/react-query';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { Button, Card, QueryError, SkeletonRows, useToast } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { queries } from '../../../shared/api/queries';
import type { CanvasNode } from '../../../shared/api/types';
import { useAuth } from '../../../shared/auth/AuthContext';
import { CanvasBoard } from '.././CanvasBoard';
import { CycleVersionsPanel } from '../CycleVersionsPanel';
import '.././CyclesPage.css';
import { KINDS } from './Kinds';
import { resolverFor } from './ResolverFor';
import { useCyclesEditor } from './useCyclesEditor';
import { CyclesInspector } from './CyclesInspector';
import { CyclesAutobuild } from './CyclesAutobuild';
import '../refusedNotice.css';

export function CyclesPage() {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  const toast = useToast();
  const list = useQuery({ queryKey: ['cycles'], queryFn: queries.adminCycles });
  const types = useQuery({ queryKey: ['admin-doc-types'], queryFn: queries.adminDocTypes });
  const { state, setter } = useViewModelState({ activeId: null as string | null });
  const { activeId } = state; const setActiveId = setter('activeId');
  const cycles = list.data?.items ?? [];
  const active = cycles.find((c) => c.id === activeId) ?? cycles[0];
  const editor = useCyclesEditor(active);
  const directory = useQuery({ queryKey: ['directory'], queryFn: () => queries.directory() });
  const people = directory.data?.items ?? [];
  const roles = profile?.catalog?.roles ?? [];
  const roleName = (r: string) => t(`roles.${r}`, { defaultValue: r });
  const cycleName = (c: { code: string; name: string; nameEn?: string; nameAr?: string }) => (i18n.language === 'ar' ? c.nameAr ?? c.nameEn : c.nameEn ?? c.nameAr) ?? t(`workflows.${c.code}`, { defaultValue: c.name });
  const labelOf = (node: { label: string; ownerRole: string | null }) => node.ownerRole && node.label === node.ownerRole ? roleName(node.ownerRole) : t(node.label, { defaultValue: node.label });
  const setBranchTarget = (nodeId: string, branch: 'true' | 'false', to: string | null) => {
    editor.setBoard((current) => {
      if (!current) return current;
      const others = current.edges.filter((e) => !(e.from === nodeId && e.branch === branch));
      const kept = others.filter((e) => !(to && e.from === nodeId && e.to === to));
      return { nodes: current.nodes, edges: to ? [...kept, { from: nodeId, to, branch }] : kept };
    });
    editor.setDirty(true);
  };
  const nodeUpdate = (id: string, patch: Partial<CanvasNode>) => {
    editor.setBoard((current) => (current ? { nodes: current.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)), edges: current.edges } : current));
    editor.setDirty(true);
    // The person is fixing the very value that was refused, so the old sentence is spent.
    editor.clearSaveError();
  };
  const boardRefused = Object.entries(editor.saveError?.board ?? {});
  if (list.isError) return <QueryError onRetry={() => { void list.refetch(); }} />;
  if (list.isLoading || !editor.board || !active) return <SkeletonRows label={t('common.loading')} rows={6} />;
  return (
    <>
      <PageHeader title={cycleName(active)} subtitle={t('canvas.cyclesSubtitle')} actions={<Button variant="primary" loading={editor.save.isPending} disabled={!editor.dirty} onClick={() => editor.save.mutate()}>{editor.dirty ? t('canvas.save') : t('canvas.savedShort')}</Button>} />
      <div className="cycles">
        <Card className="cycles__list"><p className="cycles__listLabel">{t('canvas.cycles')}</p><ul>{cycles.map((c) => (
          <li key={c.id}><button type="button" className={`cycles__item${c.id === active.id ? ' is-active' : ''}`} onClick={() => { if (editor.dirty && !window.confirm(t('canvas.discard'))) return; setActiveId(c.id); }}>
            <span className="cycles__name">{cycleName(c)}</span><span className="cycles__chip">{c.code}</span>
            {(c as { inUse?: boolean }).inUse === false && <span className="cycles__chip cycles__chip--old">{t('canvas.superseded')}</span>}
            <span className="cycles__count">{t('canvas.stageCount', { count: c.stepCount })}</span>
          </button></li>
        ))}</ul></Card>
        <div className="cycles__board">
          {boardRefused.length > 0 && (
            <div className="cycles__refused" role="alert">
              <p className="cycles__refusedHead">{t('canvas.refusedHead')}</p>
              <ul>{boardRefused.map(([path, reason]) => (
                <li key={path}>{t('canvas.refusedField', { field: path, reason })}</li>
              ))}</ul>
            </div>
          )}
          <CanvasBoard board={editor.board} kinds={KINDS} kindLabel={(kind) => t(`canvas.kind.${kind}`, { defaultValue: kind })}
            ownerLabel={(node) => node.ownerName ? `@${node.ownerName}` : node.ownerRole ? roleName(node.ownerRole) : null}
            labelOf={labelOf} onChange={(next) => { editor.setBoard(next); editor.setDirty(true); }}
            onRefuse={(message) => toast('error', message)}
            inspector={(node) => <CyclesInspector node={node} board={editor.board!} types={types} people={people} roles={roles} i18n={i18n}
              active={active} labelOf={labelOf} roleName={roleName} nodeUpdate={nodeUpdate} setBranchTarget={setBranchTarget} resolverFor={resolverFor}
              refusal={editor.saveError?.nodes[node.id]} />} />
        </div>
      </div>
      <CyclesAutobuild roles={roles} roleName={roleName} activeId={active.id}
        onBoard={(board) => { editor.setBoard(board); editor.setDirty(true); }}
        onCopied={(id) => setActiveId(id)} />
      <CycleVersionsPanel cycleId={active.id} board={editor.board} />
    </>
  );
}
