import type { MentionPerson } from '../PersonMentionPicker';
import type { PayloadDto } from '../../../shared/payload';
import { useTranslation } from 'react-i18next';
import { Select } from '../../../design-system/components';
import { PersonMentionPicker } from '.././PersonMentionPicker';
import { TypeMentionPicker } from '.././TypeMentionPicker';
import { STAGE_KINDS } from './Kinds';

export function CyclesSubflowFields({ node, board, types, i18n, active, labelOf, setBranchTarget, nodeUpdate }: PayloadDto) {
  const { t } = useTranslation();
  return (
    <>
      <TypeMentionPicker label={t('canvas.subflowType')} types={(types.data?.items ?? []).filter((ty: PayloadDto) => ty.enabled !== false && ty.code !== active.docTypeCode).map((ty: PayloadDto) => ({ code: ty.code, name: i18n.language === 'ar' ? ty.nameAr : ty.nameEn }))}
        value={(node.config.subflowTypeCode as string | undefined) ?? null}
        onSelect={(type) => nodeUpdate(node.id, { ownerKind: 'none', ownerUserId: null, ownerName: null, ownerRole: null, condition: null, config: { ...node.config, subflowTypeCode: type?.code ?? null }, ...(type ? { label: type.name } : {}) })} />
      <p className="cboard__hint">{t('canvas.subflowHint')}</p>
      {(['true', 'false'] as const).map((branch) => (
        <Select key={branch} optional label={t(`canvas.subflowBranch.${branch}`)} value={board.edges.find((e: PayloadDto) => e.from === node.id && e.branch === branch)?.to ?? ''} onChange={(e) => setBranchTarget(node.id, branch, e.target.value || null)}>
          <option value="">{t('canvas.branchNone')}</option>
          {board.nodes.filter((n: PayloadDto) => n.id !== node.id).map((n: PayloadDto) => <option key={n.id} value={n.id}>{labelOf(n)}</option>)}
        </Select>
      ))}
    </>
  );
}

export function CyclesOwnerFields({ node, people, roles, roleName, resolverFor, nodeUpdate }: PayloadDto) {
  const { t } = useTranslation();
  return (
    <>
      <Select label={t('canvas.ownerKind')} optional value={node.ownerKind === 'account' || node.ownerUserId ? 'person' : 'role'}
        onChange={(e) => nodeUpdate(node.id, e.target.value === 'person'
          ? { ownerKind: 'account', ownerUserId: null, ownerName: null, ownerRole: null, config: { ...node.config, resolver: 'fixed_role' } }
          : { ownerKind: 'role', ownerUserId: null, ownerName: null, ownerRole: roles[0] ?? null, config: { ...node.config, ...(roles[0] ? { resolver: resolverFor(roles[0]) } : {}) } })}>
        <option value="role">{t('canvas.ownerRole')}</option><option value="person">{t('canvas.ownerPerson')}</option>
      </Select>
      {node.ownerKind === 'account' || node.ownerUserId ? (
        <PersonMentionPicker label={t('canvas.ownerPerson')} people={people} value={node.ownerUserId} valueName={node.ownerName}
          onSelect={(person: MentionPerson | null) => nodeUpdate(node.id, { ownerKind: 'account', ownerUserId: person?.id ?? null, ownerName: person?.fullName ?? null, ownerRole: null, ...(person ? { label: person.fullName } : {}) })} />
      ) : (
        <Select label={t('canvas.ownerRole')} optional value={node.ownerRole ?? ''} onChange={(e) => {
          const role = e.target.value || null;
          nodeUpdate(node.id, { ownerRole: role, ownerKind: role ? 'role' : 'none', config: { ...node.config, ...(STAGE_KINDS.includes(node.kind) && role ? { resolver: resolverFor(role) } : {}) } });
        }}>
          <option value="">{t('canvas.noOwner')}</option>{roles.map((r: string) => <option key={r} value={r}>{roleName(r)}</option>)}
        </Select>
      )}
    </>
  );
}
