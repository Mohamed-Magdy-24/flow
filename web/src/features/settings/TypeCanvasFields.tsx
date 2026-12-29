import { Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton, Input, Select } from '../../design-system/components';
import type { CanvasNode, FormField } from '../../shared/api/types';

export interface FieldDraft {
  key: string;
  type: FormField['type'];
  required: boolean;
  labelEn: string;
  labelAr: string;
}

const FIELD_TYPES: FormField['type'][] = ['text', 'longtext', 'number', 'date', 'select'];

export function FieldRow({
  field,
  onChange,
  onDelete,
}: {
  field: FieldDraft;
  index: number;
  fields: FieldDraft[];
  onChange: (patch: Partial<FieldDraft>) => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="cycles__fieldRow">
      <Input label={t('docadmin.fieldKey')} required value={field.key} maxLength={24} onChange={(e) => onChange({ key: e.target.value })} />
      <Select label={t('docadmin.fieldType')} required value={field.type} onChange={(e) => onChange({ type: e.target.value as FormField['type'] })}>
        {FIELD_TYPES.map((ft) => <option key={ft} value={ft}>{t(`docadmin.type.${ft}`)}</option>)}
      </Select>
      <Input label={t('docadmin.labelEn')} required value={field.labelEn} maxLength={60} onChange={(e) => onChange({ labelEn: e.target.value })} />
      <Input label={t('docadmin.labelAr')} required value={field.labelAr} maxLength={60} dir="rtl" onChange={(e) => onChange({ labelAr: e.target.value })} />
      <div className="cycles__fieldTools">
        <label className="cycles__check">
          <input type="checkbox" checked={field.required} onChange={(e) => onChange({ required: e.target.checked })} />
          {t('canvas.required')}
        </label>
        <IconButton label={t('canvas.delete')} onClick={onDelete}><Trash2 size={13} /></IconButton>
      </div>
    </div>
  );
}

export function TypeCanvasInspector({
  node,
  cycleList,
  labelOf,
  onUpdate,
  onFields,
  fieldsOf,
}: {
  node: CanvasNode;
  cycleList: { id: string; code: string; name: string }[];
  labelOf: (node: CanvasNode) => string;
  onUpdate: (node: CanvasNode, patch: Partial<CanvasNode>) => void;
  onFields: (node: CanvasNode, fields: FieldDraft[]) => void;
  fieldsOf: (node: CanvasNode) => FieldDraft[];
}) {
  const { t } = useTranslation();
  const fields = fieldsOf(node);
  return (
    <div className="cboard__fields">
      <Input label={t('canvas.label')} required value={labelOf(node)} maxLength={80} onChange={(e) => onUpdate(node, { label: e.target.value })} />
      {node.kind === 'attachment' && (
        <Input label={t('docadmin.minAttachments')} optional hint={t('canvas.attachmentHint')} type="number" min={0} max={20}
          value={Number(node.config.minAttachments ?? 0)}
          onChange={(e) => onUpdate(node, { config: { ...node.config, minAttachments: Math.max(0, Math.min(20, Number(e.target.value) || 0)) } })} />
      )}
      {node.kind === 'cycle_link' && (
        <Select label={t('canvas.cycle')} optional value={(node.config.workflowId as string) ?? ''} onChange={(e) => onUpdate(node, { config: { ...node.config, workflowId: e.target.value } })}>
          <option value="">{t('canvas.noCycle')}</option>
          {cycleList.map((c) => <option key={c.id} value={c.id}>{t(`workflows.${c.code}`, { defaultValue: c.name })}</option>)}
        </Select>
      )}
      {node.kind === 'field_group' && (
        <>
          <label className="cycles__check">
            <input type="checkbox" checked={node.config.amountRequired === true}
              onChange={(e) => onUpdate(node, { config: { ...node.config, amountRequired: e.target.checked } })} />
            {t('docadmin.amountRequired')}
          </label>
          {fields.map((field, index) => (
            <FieldRow
              key={index}
              field={field}
              index={index}
              fields={fields}
              onChange={(patch) => onFields(node, fields.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item))}
              onDelete={() => onFields(node, fields.filter((_, itemIndex) => itemIndex !== index))}
            />
          ))}
          <Button variant="secondary" size="sm" onClick={() => onFields(node, [
            ...fields,
            { key: '', type: 'text', required: false, labelEn: '', labelAr: '' },
          ])}>
            <Plus size={14} />{t('docadmin.addField')}
          </Button>
        </>
      )}
    </div>
  );
}
