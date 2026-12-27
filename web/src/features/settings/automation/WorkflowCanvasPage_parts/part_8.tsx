import type { PayloadDto } from '../../../../shared/payload';
import { useTranslation } from 'react-i18next';
import { Input, Select, Textarea } from '../../../../design-system/components';
import { PersonMentionPicker } from '../../PersonMentionPicker';
import { ACTIONS } from './part_2';
import { COMPARISONS } from './part_4';
import { PAPER_COLUMNS } from './part_3';
import { WorkflowActionFields, WorkflowLoopFields, WorkflowTriggerFields, WorkflowWaitFields } from './part_9';

export function WorkflowInspector({ node, labels, setLabels, types, people, roles, ar, fieldOptions, t, updateNode, setConfig }: PayloadDto) {
  const cfg = node.config as {[key: string]: unknown};
  const label = labels[node.id] ?? { en: node.label, ar: node.label };
  const setLabel = (patch: Partial<{ en: string; ar: string }>) => setLabels((l: PayloadDto) => ({ ...l, [node.id]: { ...label, ...patch } }));
  const conditionEditor = (value: unknown, onChange: (next: unknown) => void) => {
    const leaf = (value ?? { field: PAPER_COLUMNS[0], cmp: 'eq', value: '' }) as { field: string; cmp: string; value?: string };
    return <>
      <Select label={t('canvas.conditionField')} value={leaf.field} onChange={(e) => onChange({ ...leaf, field: e.target.value })}>
        {PAPER_COLUMNS.map((column) => <option key={column} value={column}>{t(`automation.field.${column}`, { defaultValue: column })}</option>)}
        {fieldOptions.map((key: string) => <option key={key} value={`paper.field.${key}`}>{t('automation.field.ownField', { name: key })}</option>)}
      </Select>
      <Select label={t('canvas.conditionOp')} value={leaf.cmp} onChange={(e) => onChange({ ...leaf, cmp: e.target.value })}>{COMPARISONS.map((cmp) => <option key={cmp} value={cmp}>{t(`automation.compare.${cmp}`)}</option>)}</Select>
      {leaf.cmp !== 'empty' && leaf.cmp !== 'notEmpty' ? <Input label={t('canvas.conditionValue')} value={leaf.value ?? ''} onChange={(e) => onChange({ ...leaf, value: e.target.value })} /> : null}
    </>;
  };
  return (
    <div className="automation__inspector">
      <Input label={t('automation.canvas.labelEn')} value={label.en} onChange={(e) => setLabel({ en: e.target.value })} />
      <Input label={t('automation.canvas.labelAr')} value={label.ar} onChange={(e) => setLabel({ ar: e.target.value })} />
      <p className="automation__hint">{t(`automation.canvas.kindHint.${node.kind}`)}</p>
      {node.kind === 'trigger' && <WorkflowTriggerFields cfg={cfg} setConfig={(patch: PayloadDto) => setConfig(node, patch)} conditionEditor={conditionEditor} t={t} />}
      {node.kind === 'condition' && conditionEditor(cfg.condition, (next) => setConfig(node, { condition: next }))}
      {node.kind === 'action' && <WorkflowActionFields cfg={cfg} setConfig={(patch: PayloadDto) => setConfig(node, patch)} types={types} people={people} roles={roles} ar={ar} fieldOptions={fieldOptions} t={t} />}
      {node.kind === 'wait' && <WorkflowWaitFields cfg={cfg} setConfig={(patch: PayloadDto) => setConfig(node, patch)} t={t} />}
      {node.kind === 'loop' && <WorkflowLoopFields cfg={cfg} setConfig={(patch: PayloadDto) => setConfig(node, patch)} t={t} />}
    </div>
  );
}
