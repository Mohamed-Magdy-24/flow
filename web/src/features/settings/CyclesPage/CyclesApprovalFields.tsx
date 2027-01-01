import type { PayloadDto } from '../../../shared/payload';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { Button, IconButton, Input, Select } from '../../../design-system/components';
import { spawnsOf } from './SpawnsOf';
import { StagePermissionsFields } from './StagePermissionsFields';

export function CyclesApprovalFields({ node, board, types, people, roles, i18n, labelOf, roleName, nodeUpdate, setBranchTarget }: PayloadDto) {
  const { t } = useTranslation();
  return (
    <>
      {node.stageGrant && <div className="cboard__holder"><span className="cboard__holder-label">{t('canvas.heldBy')}</span>
        {node.stageGrant.roleCode && <span className="cboard__holder-state">{t('canvas.heldByRole', { role: roleName(node.stageGrant.roleCode) })}</span>}
        {node.stageGrant.personNames.length > 0 ? <span className="cboard__holder-state cboard__holder-state--named">{t('canvas.heldByNamed', { names: node.stageGrant.personNames.join(t('canvas.nameSeparator')) })}</span>
          : !node.stageGrant.roleCode && <span className="cboard__holder-state">{t('canvas.heldByNobody')}</span>}
        <Link className="cboard__holder-link" to={`/settings/rules?stepId=${node.stageGrant.stepId}`}>{node.stageGrant.personNames.length > 0 ? t('canvas.openGrantRule') : t('canvas.grantOnePerson')}</Link>
      </div>}
      <Select label={t('canvas.action')} value={(node.config.actionKind as string) ?? 'approve'} onChange={(e) => nodeUpdate(node.id, { config: { ...node.config, actionKind: e.target.value } })}>
        <option value="approve">{t('docadmin.approve')}</option><option value="receive_and_approve">{t('docadmin.receiveApprove')}</option>
      </Select>
      <Select label={t('canvas.returnTo')} value={(node.config.returnTo as string) ?? 'creator'} onChange={(e) => nodeUpdate(node.id, { config: { ...node.config, returnTo: e.target.value } })}>
        <option value="creator">{t('docadmin.returnCreator')}</option><option value="accounts_admin">{t('docadmin.returnAccountsAdmin')}</option>
      </Select>
      <div className="cycles__spawns">
        <p className="cycles__spawnsHead">{t('canvas.spawns')}</p>
        {spawnsOf(node).map((spawn: PayloadDto, i: number) => (
          <div key={i} className="cycles__spawnRow">
            <Select label={t('canvas.spawnType')} optional value={spawn.typeCode} onChange={(e) => nodeUpdate(node.id, { config: { ...node.config, spawns: spawnsOf(node).map((x: PayloadDto, k: number) => (k === i ? { ...x, typeCode: e.target.value } : x)) } })}>
              <option value="">{t('canvas.spawnNone')}</option>{(types.data?.items ?? []).filter((ty: PayloadDto) => ty.enabled !== false).map((ty: PayloadDto) => <option key={ty.id} value={ty.code}>{i18n.language === 'ar' ? ty.nameAr : ty.nameEn}</option>)}
            </Select>
            <label className="cycles__check"><input type="checkbox" checked={spawn.required} onChange={(e) => nodeUpdate(node.id, { config: { ...node.config, spawns: spawnsOf(node).map((x: PayloadDto, k: number) => (k === i ? { ...x, required: e.target.checked } : x)) } })} />{t('canvas.spawnRequired')}</label>
            <IconButton label={t('canvas.delete')} onClick={() => nodeUpdate(node.id, { config: { ...node.config, spawns: spawnsOf(node).filter((_: PayloadDto, k: number) => k !== i) } })}><Trash2 size={13} /></IconButton>
          </div>
        ))}
        <Button variant="secondary" size="sm" onClick={() => nodeUpdate(node.id, { config: { ...node.config, spawns: [...spawnsOf(node), { typeCode: '', required: true }] } })}><Plus size={14} />{t('canvas.addSpawn')}</Button>
      </div>
      {/* On a signing or review card the kind is the answer, so the checkbox is only for a card
          saved before the split, which still carries kind 'approval'. */}
      {node.kind === 'approval' && <label className="cycles__check"><input type="checkbox" checked={node.config.requiresSignature === true} onChange={(e) => nodeUpdate(node.id, { config: { ...node.config, requiresSignature: e.target.checked } })} />{t('docadmin.stageSignature')}</label>}
      <Input label={t('canvas.quorum')} hint={t('canvas.quorumHint')} optional type="number" min={1} max={20} step={1}
        value={typeof node.config.approvalQuorum === 'number' ? node.config.approvalQuorum : 1}
        onChange={(e) => nodeUpdate(node.id, { config: { ...node.config, approvalQuorum: Math.min(20, Math.max(1, Math.floor(Number(e.target.value) || 1))) } })} />
      <StagePermissionsFields node={node} people={people} roles={roles} roleName={roleName} nodeUpdate={nodeUpdate} />
      <p className="cycles__spawnsHead">{t('canvas.condition')}</p>
      <CyclesConditionFields node={node} board={board} labelOf={labelOf} nodeUpdate={nodeUpdate} setBranchTarget={setBranchTarget} />
    </>
  );
}

function CyclesConditionFields({ node, board, labelOf, nodeUpdate, setBranchTarget }: PayloadDto) {
  const { t } = useTranslation();
  const condition = node.condition as { field: string; op: string; value: string } | null;
  const targetOf = (branch: 'true' | 'false') => board.edges.find((e: PayloadDto) => e.from === node.id && e.branch === branch)?.to ?? '';
  return condition ? (
    <div className="cycles__condition">
      <Input label={t('canvas.conditionField')} hint={t('canvas.conditionFieldHint')} required value={condition.field} maxLength={40} onChange={(e) => nodeUpdate(node.id, { condition: { ...condition, field: e.target.value } })} />
      <Select label={t('canvas.conditionOp')} required value={condition.op} onChange={(e) => nodeUpdate(node.id, { condition: { ...condition, op: e.target.value } })}>
        {['gt', 'gte', 'lt', 'lte', 'eq', 'neq', 'contains'].map((op) => <option key={op} value={op}>{t(`canvas.op.${op}`)}</option>)}
      </Select>
      <Input label={t('canvas.conditionValue')} required value={condition.value} maxLength={40} onChange={(e) => nodeUpdate(node.id, { condition: { ...condition, value: e.target.value } })} />
      {(['true', 'false'] as const).map((branch) => <Select key={branch} label={t(`canvas.branch.${branch}`)} optional value={targetOf(branch)} onChange={(e) => setBranchTarget(node.id, branch, e.target.value || null)}>
        <option value="">{t('canvas.branchNone')}</option>{board.nodes.filter((n: PayloadDto) => n.id !== node.id).map((n: PayloadDto) => <option key={n.id} value={n.id}>{labelOf(n)}</option>)}
      </Select>)}
      <Button variant="secondary" size="sm" onClick={() => nodeUpdate(node.id, { condition: null })}>{t('canvas.conditionRemove')}</Button>
    </div>
  ) : (
    <div className="cycles__condition">
      {/* The stage asks a person, not a value: approved goes on, returned goes back to the card the
          false side names. A field condition is still there for the boards that compare an amount. */}
      {(['true', 'false'] as const).map((branch) => <Select key={branch} label={t(`canvas.outcome.${branch}`)} optional value={targetOf(branch)} onChange={(e) => setBranchTarget(node.id, branch, e.target.value || null)}>
        <option value="">{t('canvas.branchNone')}</option>{board.nodes.filter((n: PayloadDto) => n.id !== node.id).map((n: PayloadDto) => <option key={n.id} value={n.id}>{labelOf(n)}</option>)}
      </Select>)}
      <Button variant="secondary" size="sm" onClick={() => nodeUpdate(node.id, { condition: { field: 'amount', op: 'gt', value: '0' } })}><Plus size={14} />{t('canvas.conditionAdd')}</Button>
    </div>
  );
}
