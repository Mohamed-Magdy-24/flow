import type { PayloadDto } from '../../../shared/payload';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import { Button, Card, IconButton, Input, Select } from '../../../design-system/components';
import type { SignaturePlacement } from '../../../shared/api/types';

export function DocTypeSlotsAndPlacements({ state, set, roles, people, roleName }: PayloadDto) {
  const { t, i18n } = useTranslation();
  return (
    <>
      <Card>
        <h3 className="card__title">{t('docadmin.slots')}</h3>
        <p className="field__hint docedit__note">{t('docadmin.slotsHint')}</p>
        {state.attachmentSlots.length === 0 && <p className="field__hint">{t('docadmin.noSlots')}</p>}
        <ol className="docedit__list">{state.attachmentSlots.map((slot: PayloadDto, i: number) => (
          <li key={i} className="docedit__row docedit__row--field">
            <Input label={t('docadmin.slotKey')} required value={slot.key} maxLength={40} onChange={(e) => set({ attachmentSlots: state.attachmentSlots.map((x: PayloadDto, k: number) => (k === i ? { ...x, key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') } : x)) })} />
            <Input label={t('docadmin.labelEn')} required value={slot.nameEn} maxLength={80} onChange={(e) => set({ attachmentSlots: state.attachmentSlots.map((x: PayloadDto, k: number) => (k === i ? { ...x, nameEn: e.target.value } : x)) })} />
            <Input label={t('docadmin.labelAr')} required value={slot.nameAr} dir="rtl" maxLength={80} onChange={(e) => set({ attachmentSlots: state.attachmentSlots.map((x: PayloadDto, k: number) => (k === i ? { ...x, nameAr: e.target.value } : x)) })} />
            <label className="docedit__check"><input type="checkbox" checked={slot.required} onChange={(e) => set({ attachmentSlots: state.attachmentSlots.map((x: PayloadDto, k: number) => (k === i ? { ...x, required: e.target.checked } : x)) })} />{t('docadmin.slotRequired')}</label>
            <span className="docedit__tools"><IconButton label={t('docadmin.remove')} variant="ghost" onClick={() => set({ attachmentSlots: state.attachmentSlots.filter((_: PayloadDto, k: number) => k !== i) })}><Trash2 size={15} /></IconButton></span>
          </li>
        ))}</ol>
        <div className="docedit__foot"><Button variant="secondary" size="sm" disabled={state.attachmentSlots.length >= 20} onClick={() => set({ attachmentSlots: [...state.attachmentSlots, { key: `slot_${state.attachmentSlots.length + 1}`, nameEn: '', nameAr: '', required: true }] })}>{t('docadmin.addSlot')}</Button></div>
      </Card>
      <Card>
        <h3 className="card__title">{t('docadmin.placements')}</h3>
        <p className="field__hint docedit__note">{t('docadmin.placementsHint')}</p>
        {state.signaturePlacements.length === 0 && <p className="field__hint">{t('docadmin.noPlacements')}</p>}
        <ol className="docedit__list">{state.signaturePlacements.map((pl: SignaturePlacement, i: number) => {
          const setPl = (patch: Partial<SignaturePlacement>) => set({ signaturePlacements: state.signaturePlacements.map((x: SignaturePlacement, k: number) => (k === i ? { ...x, ...patch } : x)) });
          return (
            <li key={i} className="docedit__row docedit__row--field">
              <Select label={t('docadmin.placementSubject')} required value={pl.subjectKind} onChange={(e) => setPl(e.target.value === 'person' ? { subjectKind: 'person', roleCode: null, userId: people[0]?.id ?? null } : { subjectKind: 'role', userId: null, roleCode: roles[0] ?? 'cfo' })}>
                <option value="role">{t('docadmin.placementRole')}</option><option value="person">{t('docadmin.placementPerson')}</option>
              </Select>
              {pl.subjectKind === 'person' ? <Select label={t('docadmin.person')} required value={pl.userId ?? ''} onChange={(e) => setPl({ userId: e.target.value || null })}><option value="">{t('docadmin.choosePerson')}</option>{people.map((u: PayloadDto) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select>
                : <Select label={t('docadmin.role')} required value={pl.roleCode ?? ''} onChange={(e) => setPl({ roleCode: e.target.value })}>{roles.map((r: string) => <option key={r} value={r}>{roleName(r)}</option>)}</Select>}
              <Select label={t('docadmin.placementAnchor')} optional value={pl.anchor} onChange={(e) => setPl({ anchor: e.target.value })}>
                <option value="header">{t('docadmin.anchorHeader')}</option><option value="footer">{t('docadmin.anchorFooter')}</option><option value="approvals">{t('docadmin.anchorApprovals')}</option>
                {state.fields.filter((f: PayloadDto) => f.key).map((f: PayloadDto) => <option key={f.key} value={f.key}>{(i18n.language === 'ar' ? f.labelAr : f.labelEn) || f.key}</option>)}
              </Select>
              <span className="docedit__tools"><IconButton label={t('docadmin.remove')} variant="ghost" onClick={() => set({ signaturePlacements: state.signaturePlacements.filter((_: PayloadDto, k: number) => k !== i) })}><Trash2 size={15} /></IconButton></span>
            </li>
          );
        })}</ol>
        <div className="docedit__foot"><Button variant="secondary" size="sm" disabled={state.signaturePlacements.length >= 30} onClick={() => set({ signaturePlacements: [...state.signaturePlacements, { subjectKind: 'role', roleCode: roles[0] ?? 'cfo', userId: null, anchor: 'footer' }] })}>{t('docadmin.addPlacement')}</Button></div>
      </Card>
    </>
  );
}
