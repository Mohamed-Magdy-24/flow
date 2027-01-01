import type { PayloadDto } from '../../../shared/payload';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { Button, Card, IconButton, Select } from '../../../design-system/components';
import { DocumentStatus, type AdminStep } from '../../../shared/api/types';
import type { State } from './State';
import { resolverFor } from './ResolverFor';
import { move } from './Move';

export function DocTypeStepsCard({ state, set, setSteps, setStep, creating, existing, roles, people, roleName }: PayloadDto) {
  const { t } = useTranslation();
  return (
    <Card>
      <h3 className="card__title">{t('docadmin.steps')}</h3>
      {!creating && existing && existing.inFlight > 0 && <p className="field__hint docedit__note">{t('docadmin.newCycleNote', { count: existing.inFlight })}</p>}
      <p className="field__hint docedit__note">{t('docadmin.stageKindHint')}</p>
      <ol className="docedit__list">
        {state.steps.map((s: AdminStep, i: number) => (
          <li key={i} className="docedit__row docedit__row--stage">
            <span className="docedit__num">{t('docadmin.stage', { n: i + 1 })}</span>
            <Select label={t('docadmin.holder')} required value={s.assigneeUserId ? 'person' : 'role'} onChange={(e) => setStep(i, e.target.value === 'person' ? { assigneeUserId: people[0]?.id ?? '', roleCode: null, resolver: 'fixed_role' } : { assigneeUserId: null, roleCode: 'accounts_manager', resolver: 'fixed_role' })}>
              <option value="role">{t('docadmin.holderRole')}</option><option value="person">{t('docadmin.holderPerson')}</option>
            </Select>
            {s.assigneeUserId ? <Select label={t('docadmin.person')} required value={s.assigneeUserId} onChange={(e) => setStep(i, { assigneeUserId: e.target.value })}><option value="">{t('docadmin.choosePerson')}</option>{people.map((u: PayloadDto) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select>
              : <Select label={t('docadmin.role')} required value={s.roleCode ?? ''} onChange={(e) => setStep(i, { roleCode: e.target.value, resolver: resolverFor(e.target.value) })}>{roles.map((r: string) => <option key={r} value={r}>{roleName(r)}</option>)}</Select>}
            <Select label={t('docadmin.action')} required value={s.actionKind} onChange={(e) => setStep(i, { actionKind: e.target.value as AdminStep['actionKind'] })}><option value="approve">{t('docadmin.approve')}</option><option value="receive_and_approve">{t('docadmin.receiveApprove')}</option></Select>
            <Select label={t('docadmin.returnTo')} required value={s.returnTo} onChange={(e) => setStep(i, { returnTo: e.target.value as AdminStep['returnTo'] })}><option value="creator">{t('docadmin.returnCreator')}</option><option value="accounts_admin">{t('docadmin.returnAccountsAdmin')}</option></Select>
            <Select label={t('docadmin.stageKind')} required value={s.requiresSignature ? 'signs' : 'reviews'} onChange={(e) => setStep(i, { requiresSignature: e.target.value === 'signs' })}>
              <option value="signs">{t('docadmin.stageSigns')}</option><option value="reviews">{t('docadmin.stageReviews')}</option>
            </Select>
            <span className="docedit__tools">
              <IconButton label={t('docadmin.up')} variant="ghost" onClick={() => setSteps(move(state.steps, i, -1))}><ArrowUp size={15} /></IconButton>
              <IconButton label={t('docadmin.down')} variant="ghost" onClick={() => setSteps(move(state.steps, i, 1))}><ArrowDown size={15} /></IconButton>
              <IconButton label={t('docadmin.remove')} variant="ghost" disabled={state.steps.length === 1} onClick={() => setSteps(state.steps.filter((_: PayloadDto, k: number) => k !== i))}><Trash2 size={15} /></IconButton>
            </span>
          </li>
        ))}
      </ol>
      <div className="docedit__foot">
        <Button variant="secondary" size="sm" disabled={state.steps.length >= 15} onClick={() => setSteps([...state.steps, { roleCode: 'accounts_manager', resolver: 'fixed_role', actionKind: 'approve', returnTo: 'creator', requiresSignature: false }])}>{t('docadmin.addStage')}</Button>
        <Select label={t('docadmin.terminal')} required value={state.terminalState} onChange={(e) => set({ terminalState: e.target.value as State['terminalState'] })}><option value={DocumentStatus.Approved}>{t('docadmin.terminalApproved')}</option><option value={DocumentStatus.AtPurchasing}>{t('docadmin.terminalPurchasing')}</option></Select>
      </div>
    </Card>
  );
}
