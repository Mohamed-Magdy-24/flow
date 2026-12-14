import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { EmptyState, QueryError, SkeletonRows } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { AdminDocType, CycleCanvas } from '../../shared/api/types';
import { CanvasBoard, emptyNode, type Board } from './CanvasBoard';
import { AutomationTabs } from './automation/AutomationTabs';
import './CyclesPage.css';

const COL = 360;
const ROW = 170;

/**
 * Everything he built in one place: every document type, every cycle, and every link between them.
 * A type points at the cycle it walks; a stage points at the papers it raises. Read-only: the cards
 * open the thing they stand for, and the work happens in the editor.
 */
export function AutomationPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const types = useQuery({ queryKey: ['admin-doc-types'], queryFn: queries.adminDocTypes });
  const cycles = useQuery({ queryKey: ['cycles'], queryFn: () => api<{ items: CycleCanvas[] }>('/admin/cycles') });

  if (types.isError || cycles.isError) return <QueryError onRetry={() => { void types.refetch(); void cycles.refetch(); }} />;
  if (types.isLoading || cycles.isLoading) return <SkeletonRows label={t('common.loading')} rows={6} />;

  const typeList = types.data!.items;
  const cycleList = cycles.data!.items;
  const nameOf = (x: AdminDocType) => (i18n.language === 'ar' ? x.nameAr : x.nameEn);
  // A cycle's own names come first: the Arabic title the person typed is the one to show. Only a cycle
  // with no Arabic of its own falls back to the translation key, and then to its stored name - which is
  // why the older cycles used to read in English on the Arabic board.
  const cycleName = (c: CycleCanvas) => (i18n.language === 'ar' ? c.nameAr ?? c.nameEn : c.nameEn ?? c.nameAr) || t(`workflows.${c.code}`, { defaultValue: c.name });

  const nodes: Board['nodes'] = [];
  const edges: Board['edges'] = [];
  typeList.forEach((ty, i) => {
    const node = emptyNode('field_group', nameOf(ty), 40, 40 + i * ROW);
    node.config = { kind: 'type', typeId: ty.id, code: ty.code };
    nodes.push(node);
  });
  cycleList.forEach((c, i) => {
    const node = emptyNode('cycle_link', cycleName(c), 40 + COL, 40 + i * ROW);
    node.config = { kind: 'cycle', cycleId: c.id };
    nodes.push(node);
  });
  const typeNode = (code: string) => nodes.find((n) => n.config.code === code);
  for (const ty of typeList) {
    const from = typeNode(ty.code);
    const to = nodes.find((n) => n.config.kind === 'cycle' && n.config.cycleId === ty.workflowId);
    if (from && to) edges.push({ from: from.id, to: to.id });
  }
  let spawned = 0;
  for (const c of cycleList) {
    for (const stage of c.nodes) {
      const spawns = (stage.config.spawns as { typeCode?: string; required?: boolean }[] | undefined) ?? [];
      for (const spawn of spawns) {
        const from = nodes.find((n) => n.config.kind === 'cycle' && n.config.cycleId === c.id);
        const to = spawn.typeCode ? typeNode(spawn.typeCode) : undefined;
        if (from && to) {
          edges.push({ from: from.id, to: to.id });
          spawned += 1;
        }
      }
    }
  }

  return (
    <>
      <PageHeader title={t('automation.title')} subtitle={t('automation.subtitle')} />
      <AutomationTabs active="board" />
      {nodes.length === 0 ? (
        <EmptyState title={t('automation.empty')} />
      ) : (
        <CanvasBoard
          board={{ nodes, edges }}
          kinds={[]}
          readOnly
          kindLabel={(kind) => t(`canvas.kind.${kind}`, { defaultValue: kind })}
          ownerLabel={(node) => (node.config.kind === 'cycle' ? t('automation.cycle') : t('automation.type'))}
          onChange={() => undefined}
        />
      )}
      <p className="cycles__link">{t('automation.count', { count: typeList.length + cycleList.length + spawned, types: typeList.length, cycles: cycleList.length, links: spawned })}</p>
      <div className="cycles__link">
        {typeList.map((ty) => (
          <button key={ty.id} type="button" className="cboard__cancel" onClick={() => navigate(`/settings/document-types/${ty.id}`)}>
            {nameOf(ty)}
          </button>
        ))}
      </div>
    </>
  );
}
