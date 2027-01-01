import type { PayloadDto } from '../../../shared/payload';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Input } from '../../../design-system/components';
import { CyclesApprovalFields } from './CyclesApprovalFields';
import { CyclesOwnerFields, CyclesSubflowFields } from './CyclesFields';
import { propertyName, refusedElsewhere } from './canvasRefusalFields';
import { CyclesPaperFields } from './CyclesPaperFields';
import { CyclesPaperRoles } from './CyclesPaperRoles';
import { STAGE_KINDS } from './Kinds';

export function CyclesInspector({
  node, board, types, people, roles, i18n, active, labelOf, roleName, nodeUpdate, setBranchTarget, resolverFor, refusal,
}: PayloadDto) {
  const { t } = useTranslation();
  return (
    <div className="cboard__fields">
      {node.kind === 'trigger' && <CyclesPaperFields node={node} types={types} i18n={i18n} nodeUpdate={nodeUpdate} />}
      {node.kind === 'paper' && <>
        <CyclesPaperFields node={node} types={types} i18n={i18n} nodeUpdate={nodeUpdate} />
        {node.config?.unusedSide && <p className="cboard__hint" role="status">{t('canvas.paperUnusedSide')}</p>}
        <CyclesPaperRoles node={node} board={board} people={people} roles={roles} roleName={roleName} nodeUpdate={nodeUpdate} />
      </>}
      {STAGE_KINDS.includes(node.kind) && <p className="cboard__hint">{t('canvas.whoPrints')} · <Link to="/settings/paper-permissions">{t('canvas.whoPrintsHint')}</Link></p>}
      <Input label={t('canvas.label')} required value={labelOf(node)} maxLength={80} error={refusal?.label}
        onChange={(e) => nodeUpdate(node.id, { label: e.target.value })} />
      {refusedElsewhere(refusal, 'label').map(([property, reason]) => (
        <p key={property} className="cboard__hint" role="alert">{t('canvas.refusedField', { field: propertyName(t, property), reason })}</p>
      ))}
      {node.kind === 'subflow' && <CyclesSubflowFields node={node} board={board} types={types} i18n={i18n} active={active} labelOf={labelOf} setBranchTarget={setBranchTarget} nodeUpdate={nodeUpdate} />}
      {node.kind !== 'trigger' && node.kind !== 'subflow' && <CyclesOwnerFields node={node} people={people} roles={roles} i18n={i18n} roleName={roleName} resolverFor={resolverFor} nodeUpdate={nodeUpdate} />}
      {STAGE_KINDS.includes(node.kind) && <CyclesApprovalFields node={node} board={board} types={types} people={people} roles={roles} i18n={i18n} labelOf={labelOf} roleName={roleName} nodeUpdate={nodeUpdate} setBranchTarget={setBranchTarget} />}
    </div>
  );
}
