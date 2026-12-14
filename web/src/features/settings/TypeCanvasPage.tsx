import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { Button, EmptyState, IconButton, Input, QueryError, Select, SkeletonRows, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { Canvas, CanvasNode, CycleCanvas, FormField } from '../../shared/api/types';
import { useApiError } from '../../shared/hooks/useApiError';
import { CanvasBoard, type Board } from './CanvasBoard';
import './CyclesPage.css';

const KINDS = ['field_group', 'attachment', 'cycle_link'];
const FIELD_TYPES: FormField['type'][] = ['text', 'longtext', 'number', 'date', 'select'];

interface FieldDraft {
  key: string;
  type: FormField['type'];
  required: boolean;
  labelEn: string;
  labelAr: string;
}

const fieldsOf = (node: CanvasNode): FieldDraft[] => {
  const raw = (node.config.fields as FieldDraft[] | undefined) ?? [];
  return raw.map((f) => ({ key: f.key, type: f.type, required: f.required === true, labelEn: f.labelEn ?? '', labelAr: f.labelAr ?? '' }));
};

/**
 * What the paper carries: its field groups, its attachments and the cycle it walks. The canvas is the
 * document type's own picture; saving folds it back into the form the requester fills.
 */
export function TypeCanvasPage() {
  const { t, i18n } = useTranslation();
  const { id = '' } = useParams();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const types = useQuery({ queryKey: ['admin-doc-types'], queryFn: queries.adminDocTypes });
  const cycles = useQuery({ queryKey: ['cycles'], queryFn: () => api<{ items: CycleCanvas[] }>('/admin/cycles') });
  const canvas = useQuery({ queryKey: ['type-canvas', id], queryFn: () => api<Canvas>(`/admin/document-types/${id}/canvas`), enabled: Boolean(id) });
  const [board, setBoard] = useState<Board | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (canvas.data) {
      setBoard({ nodes: canvas.data.nodes, edges: canvas.data.edges });
      setDirty(false);
    }
  }, [canvas.data]);

  const docType = types.data?.items.find((x) => x.id === id);
  const cycleList = cycles.data?.items ?? [];
  const kindLabel = (kind: string) => t(`canvas.kind.${kind}`, { defaultValue: kind });
  const labelOf = (node: CanvasNode) => t(node.label, { defaultValue: node.label });
  const cycleName = (wid: string) => {
    const found = cycleList.find((c) => c.id === wid);
    return found ? t(`workflows.${found.code}`, { defaultValue: found.name }) : t('canvas.noCycle');
  };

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
    onError: (e) => toast('error', apiError(e)),
  });

  if (types.isError || canvas.isError) return <QueryError onRetry={() => { void types.refetch(); void canvas.refetch(); }} />;
  if (!board || canvas.isLoading) return <SkeletonRows label={t('common.loading')} rows={6} />;

  const update = (node: CanvasNode, patch: Partial<CanvasNode>) => {
    setBoard((current) => (current ? { nodes: current.nodes.map((n) => (n.id === node.id ? { ...n, ...patch } : n)), edges: current.edges } : current));
    setDirty(true);
  };

  const setFields = (node: CanvasNode, fields: FieldDraft[]) => update(node, { config: { ...node.config, fields } });

  return (
    <>
      <PageHeader
        title={docType ? `${docType.code} · ${i18n.language === 'ar' ? docType.nameAr : docType.nameEn}` : t('canvas.typeTitle')}
        subtitle={t('canvas.typeSubtitle')}
        actions={
          <>
            <Link to="/settings/document-types" className="btn btn--ghost btn--sm">
              {t('docadmin.back')}
            </Link>
            <Button variant="primary" loading={save.isPending} disabled={!dirty} onClick={() => save.mutate()}>
              {dirty ? t('canvas.save') : t('canvas.savedShort')}
            </Button>
          </>
        }
      />
      <CanvasBoard
        onRefuse={(message) => toast('error', message)}
        board={board}
        kinds={KINDS}
        kindLabel={kindLabel}
        labelOf={labelOf}
        ownerLabel={(node) =>
          node.kind === 'cycle_link' ? cycleName((node.config.workflowId as string) ?? '') : node.kind === 'attachment' ? t('canvas.kind.attachment') : null
        }
        nodeNote={(node) =>
          node.kind === 'field_group'
            ? t('canvas.fieldCount', { count: fieldsOf(node).length })
            : node.kind === 'attachment'
              ? t('canvas.minCount', { count: Number(node.config.minAttachments ?? 0) })
              : null
        }
        onChange={(next) => {
          setBoard(next);
          setDirty(true);
        }}
        inspector={(node) => (
          <div className="cboard__fields">
            <Input label={t('canvas.label')} value={labelOf(node)} maxLength={80} onChange={(e) => update(node, { label: e.target.value })} />
            {node.kind === 'attachment' && (
              <Input
                label={t('docadmin.minAttachments')}
                hint={t('canvas.attachmentHint')}
                type="number"
                min={0}
                max={20}
                value={Number(node.config.minAttachments ?? 0)}
                onChange={(e) => update(node, { config: { ...node.config, minAttachments: Math.max(0, Math.min(20, Number(e.target.value) || 0)) } })}
              />
            )}
            {node.kind === 'cycle_link' && (
              <Select
                label={t('canvas.cycle')}
                value={(node.config.workflowId as string) ?? ''}
                onChange={(e) => update(node, { config: { ...node.config, workflowId: e.target.value } })}
              >
                <option value="">{t('canvas.noCycle')}</option>
                {cycleList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {t(`workflows.${c.code}`, { defaultValue: c.name })}
                  </option>
                ))}
              </Select>
            )}
            {node.kind === 'field_group' && (
              <>
                <label className="cycles__check">
                  <input
                    type="checkbox"
                    checked={node.config.amountRequired === true}
                    onChange={(e) => update(node, { config: { ...node.config, amountRequired: e.target.checked } })}
                  />
                  {t('docadmin.amountRequired')}
                </label>
                {fieldsOf(node).map((field, i) => {
                  const all = fieldsOf(node);
                  const setField = (patchField: Partial<FieldDraft>) => setFields(node, all.map((f, k) => (k === i ? { ...f, ...patchField } : f)));
                  return (
                    <div key={i} className="cycles__fieldRow">
                      <Input label={t('docadmin.fieldKey')} value={field.key} maxLength={24} onChange={(e) => setField({ key: e.target.value })} />
                      <Select label={t('docadmin.fieldType')} value={field.type} onChange={(e) => setField({ type: e.target.value as FormField['type'] })}>
                        {FIELD_TYPES.map((ft) => (
                          <option key={ft} value={ft}>
                            {t(`docadmin.type.${ft}`)}
                          </option>
                        ))}
                      </Select>
                      <Input label={t('docadmin.labelEn')} value={field.labelEn} maxLength={60} onChange={(e) => setField({ labelEn: e.target.value })} />
                      <Input label={t('docadmin.labelAr')} value={field.labelAr} maxLength={60} dir="rtl" onChange={(e) => setField({ labelAr: e.target.value })} />
                      <div className="cycles__fieldTools">
                        <label className="cycles__check">
                          <input type="checkbox" checked={field.required} onChange={(e) => setField({ required: e.target.checked })} />
                          {t('canvas.required')}
                        </label>
                        <IconButton label={t('canvas.delete')} onClick={() => setFields(node, all.filter((_, k) => k !== i))}>
                          <Trash2 size={13} />
                        </IconButton>
                      </div>
                    </div>
                  );
                })}
                <Button variant="secondary" size="sm" onClick={() => setFields(node, [...fieldsOf(node), { key: '', type: 'text', required: false, labelEn: '', labelAr: '' }])}>
                  <Plus size={14} />
                  {t('docadmin.addField')}
                </Button>
              </>
            )}
          </div>
        )}
      />
      <p className="cycles__link">{t('canvas.typeHint')}</p>
    </>
  );
}
