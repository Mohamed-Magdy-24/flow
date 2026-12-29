import type { PayloadDto } from '../../../shared/payload';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { Button, Card, IconButton, Input, Select } from '../../../design-system/components';
import type { FormField } from '../../../shared/api/types';
import { PdfTemplatePanel } from '.././PdfTemplatePanel';
import { FIELD_TYPES } from './FieldTypes';
import { move } from './Move';

export function DocTypeStatusesFieldsAndSave({ state, set, setStatus, setField, labelPatch, keyLocked, keyOk, creating, id, valid, reasons, save, setErrors }: PayloadDto) {
  const { t } = useTranslation();
  return (
    <>
      <Card>
        <h3 className="card__title">{t('docadmin.statuses')}</h3>
        <p className="field__hint docedit__note">{t('docadmin.statusesHint')}</p>
        <ol className="docedit__list">{state.statuses.map((s: PayloadDto, i: number) => (
          <li key={s.code} className="docedit__row docedit__row--status">
            <span className="docedit__num">{i + 1}</span><span className="docedit__status">{s.code}</span>
            <Input label={t('docadmin.labelEn')} required value={s.nameEn ?? ''} onChange={(e) => setStatus(i, { nameEn: e.target.value })} maxLength={80} />
            <Input label={t('docadmin.labelAr')} required value={s.nameAr ?? ''} dir="rtl" onChange={(e) => setStatus(i, { nameAr: e.target.value })} maxLength={80} />
            <span className="docedit__tools">
              <IconButton label={t('docadmin.up')} variant="ghost" onClick={() => set({ statuses: move(state.statuses, i, -1) })}><ArrowUp size={15} /></IconButton>
              <IconButton label={t('docadmin.down')} variant="ghost" onClick={() => set({ statuses: move(state.statuses, i, 1) })}><ArrowDown size={15} /></IconButton>
            </span>
          </li>
        ))}</ol>
      </Card>
      <Card>
        <h3 className="card__title">{t('docadmin.fields')}</h3>
        {state.fields.length === 0 && <p className="field__hint">{t('docadmin.noFields')}</p>}
        <ol className="docedit__list">{state.fields.map((f: PayloadDto, i: number) => (
          <li key={i} className="docedit__row docedit__row--field">
            <Input label={t('docadmin.fieldKey')} required value={f.key} disabled={keyLocked(f)} hint={f.keyManual || keyLocked(f) ? t('docadmin.fieldKeyHint') : undefined} error={keyOk(f) ? undefined : t('docadmin.fieldKeyInvalid')} onChange={(e) => setField(i, { key: e.target.value, keyManual: true, ...((f.labelKey ?? '').startsWith('custom.') || !f.labelKey ? { labelKey: `custom.${e.target.value}` } : {}) })} maxLength={40} />
            <Input label={t('docadmin.labelEn')} required value={f.labelEn ?? ''} onChange={(e) => setField(i, labelPatch({ labelEn: e.target.value }, f))} maxLength={80} />
            <Input label={t('docadmin.labelAr')} required value={f.labelAr ?? ''} dir="rtl" onChange={(e) => setField(i, labelPatch({ labelAr: e.target.value }, f))} maxLength={80} />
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
      {!creating && id && <PdfTemplatePanel typeId={id} stageRoles={[...new Set(state.steps.map((s: PayloadDto) => s.roleCode).filter((r: string | null): r is string => Boolean(r)))] as string[]} />}
      <div className="docedit__save">
        {!valid && <p className="field__hint" role="status" data-save-reasons="true">{t('docadmin.reason.title')}: {reasons.join(' · ')}</p>}
        <Button disabled={!valid} loading={save.isPending} onClick={() => { setErrors({}); save.mutate(); }}>{creating ? t('docadmin.create') : t('docadmin.save')}</Button>
      </div>
    </>
  );
}
