import type { PayloadDto } from '../../../shared/payload';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { Button, Card, IconButton, Input, SingleNameInput, Select } from '../../../design-system/components';
import type { FormField } from '../../../shared/api/types';
import { FIELD_TYPES } from './FieldTypes';
import { move } from './Move';

/** What the paper carries: one row per field, in the order it prints. */
export function DocTypeFieldsCard({ state, set, setField, labelPatch, keyLocked, keyOk }: PayloadDto) {
  const { t } = useTranslation();
  return (
      <Card>
        <h3 className="card__title">{t('docadmin.fields')}</h3>
        {state.fields.length === 0 && <p className="field__hint">{t('docadmin.noFields')}</p>}
        <ol className="docedit__list">{state.fields.map((f: PayloadDto, i: number) => (
          <li key={i} className="docedit__row docedit__row--field">
            <Input label={t('docadmin.fieldKey')} required value={f.key} disabled={keyLocked(f)} hint={f.keyManual || keyLocked(f) ? t('docadmin.fieldKeyHint') : undefined} error={keyOk(f) ? undefined : t('docadmin.fieldKeyInvalid')} onChange={(e) => setField(i, { key: e.target.value, keyManual: true, ...((f.labelKey ?? '').startsWith('custom.') || !f.labelKey ? { labelKey: `custom.${e.target.value}` } : {}) })} maxLength={40} />
            <SingleNameInput label={t('common.name')} required value={{ nameEn: f.labelEn ?? '', nameAr: f.labelAr ?? '' }} onChange={(next) => setField(i, labelPatch({ labelEn: next.nameEn, labelAr: next.nameAr }, f))} maxLength={80} />
            <Select label={t('docadmin.fieldType')} required value={f.type} onChange={(e) => setField(i, { type: e.target.value as FormField['type'] })}>{FIELD_TYPES.map((x) => <option key={x} value={x}>{t(`docadmin.type.${x}`)}</option>)}</Select>
            <Select label={t('docadmin.fieldRole')} required hint={f.reference === true ? t('docadmin.fieldRoleHint') : undefined} value={f.reference ? 'reference' : 'approver'} onChange={(e) => setField(i, e.target.value === 'reference' ? { reference: true, required: false } : { reference: false })}>
              <option value="approver">{t('docadmin.roleApprover')}</option><option value="reference">{t('docadmin.roleReference')}</option>
            </Select>
            <Select label={t('docadmin.required')} disabled={f.reference === true} value={f.required ? '1' : '0'} onChange={(e) => setField(i, { required: e.target.value === '1' })}><option value="1">{t('common.yes')}</option><option value="0">{t('common.no')}</option></Select>
            {f.type === 'select' && <Input label={t('docadmin.options')} optional value={(f.options ?? []).join(',')} onChange={(e) => setField(i, { options: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} />}
            <span className="docedit__tools">
              <IconButton label={t('docadmin.up')} variant="ghost" onClick={() => set({ fields: move(state.fields, i, -1) })}><ArrowUp size={15} /></IconButton>
              <IconButton label={t('docadmin.down')} variant="ghost" onClick={() => set({ fields: move(state.fields, i, 1) })}><ArrowDown size={15} /></IconButton>
              <IconButton label={t('docadmin.remove')} variant="ghost" onClick={() => set({ fields: state.fields.filter((_: PayloadDto, k: number) => k !== i) })}><Trash2 size={15} /></IconButton>
            </span>
          </li>
        ))}</ol>
        <div className="docedit__foot"><Button variant="secondary" size="sm" disabled={state.fields.length >= 30} onClick={() => set({ fields: [...state.fields, { key: '', type: 'text', required: false, labelKey: '', labelEn: '', labelAr: '' }] })}>{t('docadmin.addField')}</Button></div>
      </Card>
  );
}
