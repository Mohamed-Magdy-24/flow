import type { PayloadDto } from '../../../shared/payload';
import { useTranslation } from 'react-i18next';
import { Card, Input, Select } from '../../../design-system/components';
import { CORE_APPROVAL_KEYS } from './CoreApprovalKeys';

export function DocTypeBasicsCard({ state, set, creating, roles, roleName }: PayloadDto) {
  const { t, i18n } = useTranslation();
  return (
    <Card>
      <div className="docedit__grid">
        <Input label={t('docadmin.code')} hint={t('docadmin.codeHint')} value={state.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} disabled={!creating} maxLength={6} required />
        <Select label={t('common.status')} value={state.enabled ? '1' : '0'} onChange={(e) => set({ enabled: e.target.value === '1' })}><option value="1">{t('docadmin.enabled')}</option><option value="0">{t('docadmin.disabled')}</option></Select>
        <Input label={t('docadmin.nameEn')} value={state.nameEn} onChange={(e) => set({ nameEn: e.target.value })} maxLength={80} required />
        <Input label={t('docadmin.nameAr')} value={state.nameAr} onChange={(e) => set({ nameAr: e.target.value })} maxLength={80} dir="rtl" required />
        <Select label={t('docadmin.amountRequired')} value={state.amountRequired ? '1' : '0'} onChange={(e) => set({ amountRequired: e.target.value === '1' })}><option value="0">{t('common.no')}</option><option value="1">{t('common.yes')}</option></Select>
        <Input label={t('docadmin.minAttachments')} hint={t('docadmin.minAttachmentsHint')} type="number" min={0} max={20} value={state.minAttachments} onChange={(e) => set({ minAttachments: Math.max(0, Math.min(20, Number(e.target.value) || 0)) })} optional />
        <Select label={t('docadmin.requiresSignature')} optional value={state.requiresSignature ? '1' : '0'} onChange={(e) => set({ requiresSignature: e.target.value === '1' })}><option value="0">{t('common.no')}</option><option value="1">{t('common.yes')}</option></Select>
        <Select label={t('docadmin.allowSelfPayment')} optional hint={t('docadmin.allowSelfPaymentHint')} value={state.allowSelfPayment ? '1' : '0'} onChange={(e) => set({ allowSelfPayment: e.target.value === '1' })}><option value="0">{t('common.no')}</option><option value="1">{t('common.yes')}</option></Select>
      </div>
      <fieldset className="docedit__sub">
        <legend className="field__label">{t('docadmin.approvalFields')}</legend>
        <div className="docedit__checks">
          {[...CORE_APPROVAL_KEYS.map((key) => ({ key, label: t(`common.${key}`) })),
            ...state.fields.filter((f: PayloadDto) => f.key && !f.reference && !CORE_APPROVAL_KEYS.includes(f.key)).map((f: PayloadDto) => ({ key: f.key, label: i18n.language === 'ar' ? f.labelAr : f.labelEn }))].map(({ key, label }, i) => (
            <label key={`${key}:${i}`} className="docedit__check"><input type="checkbox" checked={state.approvalFields.includes(key)} onChange={(e) => set({ approvalFields: e.target.checked ? [...state.approvalFields, key] : state.approvalFields.filter((x: string) => x !== key) })} />{label || t('docadmin.unnamedApprovalField')}</label>
          ))}
        </div>
      </fieldset>
      <div className="docedit__sub"><div className="field__label">{t('docadmin.creators')}</div><div className="docedit__checks">
        {roles.map((r: string) => <label key={r} className="docedit__check"><input type="checkbox" checked={state.creatorRoles.includes(r)} onChange={(e) => set({ creatorRoles: e.target.checked ? [...state.creatorRoles, r] : state.creatorRoles.filter((x: string) => x !== r) })} />{roleName(r)}</label>)}
      </div></div>
    </Card>
  );
}
