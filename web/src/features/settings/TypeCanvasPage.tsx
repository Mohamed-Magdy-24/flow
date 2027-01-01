import { Link } from 'react-router-dom';
import { Button, QueryError, SkeletonRows } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import type { CanvasNode } from '../../shared/api/types';
import { CanvasBoard } from './CanvasBoard';
import { TypeCanvasInspector } from './TypeCanvasFields';
import type { FieldDraft } from './TypeCanvasFields';
import { useTypeCanvasPage } from './useTypeCanvasPage';
import './CyclesPage.css';
import './refusedNotice.css';

const KINDS = ['field_group', 'attachment', 'cycle_link'];

export function TypeCanvasPage() {
  const state = useTypeCanvasPage();
  const { t, i18n } = state;
  if (state.types.isError || state.canvas.isError) {
    return <QueryError onRetry={() => { void state.types.refetch(); void state.canvas.refetch(); }} />;
  }
  if (!state.board || state.canvas.isLoading) return <SkeletonRows label={t('common.loading')} rows={6} />;
  const kindLabel = (kind: string) => t(`canvas.kind.${kind}`, { defaultValue: kind });
  const labelOf = (node: CanvasNode) => t(node.label, { defaultValue: node.label });
  const cycleName = (workflowId: string) => {
    const found = state.cycleList.find((cycle) => cycle.id === workflowId);
    return found ? t(`workflows.${found.code}`, { defaultValue: found.name }) : t('canvas.noCycle');
  };
  const fieldsOf = (node: CanvasNode): FieldDraft[] => (node.config.fields as FieldDraft[] | undefined)?.map((field) => ({
    key: field.key, type: field.type, required: field.required === true,
    labelEn: field.labelEn ?? '', labelAr: field.labelAr ?? '',
  })) ?? [];
  return (
    <>
      <PageHeader
        title={state.docType ? `${state.docType.code} · ${i18n.language === 'ar' ? state.docType.nameAr : state.docType.nameEn}` : t('canvas.typeTitle')}
        subtitle={t('canvas.typeSubtitle')}
        actions={<>
          <Link to="/settings/document-types" className="btn btn--ghost btn--sm">{t('docadmin.back')}</Link>
          <Button variant="primary" loading={state.save.isPending} disabled={!state.dirty} onClick={() => state.save.mutate()}>
            {state.dirty ? t('canvas.save') : t('canvas.savedShort')}
          </Button>
        </>}
      />
      {Object.keys(state.saveError?.board ?? {}).length > 0 && (
        <div className="cycles__refused" role="alert">
          <p className="cycles__refusedHead">{t('canvas.refusedHead')}</p>
          <ul>{Object.entries(state.saveError?.board ?? {}).map(([path, reason]) => (
            <li key={path}>{t('canvas.refusedField', { field: path, reason })}</li>
          ))}</ul>
        </div>
      )}
      <CanvasBoard
        onRefuse={(message) => state.toast('error', message)} board={state.board} kinds={KINDS}
        kindLabel={kindLabel} labelOf={labelOf}
        ownerLabel={(node) => node.kind === 'cycle_link'
          ? cycleName((node.config.workflowId as string) ?? '') : node.kind === 'attachment'
            ? t('canvas.kind.attachment') : null}
        nodeNote={(node) => node.kind === 'field_group'
          ? t('canvas.fieldCount', { count: fieldsOf(node).length })
          : node.kind === 'attachment' ? t('canvas.minCount', { count: Number(node.config.minAttachments ?? 0) }) : null}
        onChange={(board) => { state.setBoard(board); state.setDirty(true); }}
        inspector={(node) => <TypeCanvasInspector node={node} cycleList={state.cycleList} labelOf={labelOf}
          onUpdate={state.update} onFields={state.setFields} fieldsOf={fieldsOf} refusal={state.saveError?.nodes[node.id]} />}
      />
      <p className="cycles__link">{t('canvas.typeHint')}</p>
    </>
  );
}
