import { type PayloadDto } from '../../../../shared/payload';
import { Input, SingleNameInput, Select } from '../../../../design-system/components';
import { type MentionPerson, PersonMentionPicker } from '../../PersonMentionPicker';
import { COMPARISONS, PAPER_COLUMNS } from './workflowNodeCatalog';
import { WorkflowActionFields, WorkflowLoopFields, WorkflowTriggerFields, WorkflowWaitFields } from './WorkflowNodeFields';

export function WorkflowInspector({ node, labels, setLabels, types, people, roles, ar, fieldOptions, t, setConfig }: PayloadDto) {
  const cfg = node.config as {[key: string]: unknown};
  const label = labels[node.id] ?? { en: node.label, ar: node.label };
  const setLabel = (patch: Partial<{ en: string; ar: string }>) => setLabels((l: PayloadDto) => ({ ...l, [node.id]: { ...label, ...patch } }));
  const conditionEditor = (value: unknown, onChange: (next: unknown) => void) => {
    const leaf = (value ?? { field: PAPER_COLUMNS[0], cmp: 'eq', value: '' }) as { field: string; cmp: string; value?: string };
    return <>
      <Select label={t('canvas.conditionField')} required value={leaf.field} onChange={(e) => onChange({ ...leaf, field: e.target.value })}>
        {PAPER_COLUMNS.map((column) => <option key={column} value={column}>{t(`automation.field.${column}`, { defaultValue: column })}</option>)}
        {fieldOptions.map((key: string) => <option key={key} value={`paper.field.${key}`}>{t('automation.field.ownField', { name: key })}</option>)}
      </Select>
      <Select label={t('canvas.conditionOp')} required value={leaf.cmp} onChange={(e) => onChange({ ...leaf, cmp: e.target.value })}>{COMPARISONS.map((cmp) => <option key={cmp} value={cmp}>{t(`automation.compare.${cmp}`)}</option>)}</Select>
      {leaf.cmp !== 'empty' && leaf.cmp !== 'notEmpty' ? <Input label={t('canvas.conditionValue')} required value={leaf.value ?? ''} onChange={(e) => onChange({ ...leaf, value: e.target.value })} /> : null}
    </>;
  };
  return (
    <div className="automation__inspector">
      <SingleNameInput label={t('common.name')} required value={{ nameEn: label.en, nameAr: label.ar }} onChange={(next) => setLabel({ en: next.nameEn, ar: next.nameAr })} />
      <p className="automation__hint">{t(`automation.canvas.kindHint.${node.kind}`)}</p>
      {node.kind === 'trigger' && <WorkflowTriggerFields cfg={cfg} setConfig={(patch: PayloadDto) => setConfig(node, patch)} conditionEditor={conditionEditor} t={t} />}
      {node.kind === 'condition' && conditionEditor(cfg.condition, (next) => setConfig(node, { condition: next }))}
      {node.kind === 'action' && <WorkflowActionFields cfg={cfg} setConfig={(patch: PayloadDto) => setConfig(node, patch)} types={types} people={people} roles={roles} ar={ar} fieldOptions={fieldOptions} t={t} />}
      {node.kind === 'wait' && <WorkflowWaitFields cfg={cfg} setConfig={(patch: PayloadDto) => setConfig(node, patch)} conditionEditor={conditionEditor} t={t} />}
      {node.kind === 'approve' && <>
        <PersonMentionPicker label={t('automation.canvas.executor')} people={people} value={typeof cfg.executorUserId === 'string' ? cfg.executorUserId : null} valueName={null} onSelect={(person: MentionPerson | null) => setConfig(node, { executorUserId: person?.id ?? null })} />
        <p className="automation__hint">{t('automation.canvas.approveHint')}</p>
      </>}
      {node.kind === 'loop' && <WorkflowLoopFields cfg={cfg} setConfig={(patch: PayloadDto) => setConfig(node, patch)} t={t} />}
    </div>
  );
}
