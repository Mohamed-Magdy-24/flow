import type { AccessRequestOptions } from '../../shared/api/types';
import type { PayloadDto } from '../../shared/payload';
import { useTranslation } from 'react-i18next';
import { RefusedGroups } from './accessRefusalGroups';
import { Button, Dialog, Textarea } from '../../design-system/components';

function Checks({ items, value, onChange }: {
  items: { key: string; label: string }[];
  value: string[];
  onChange: (value: string[]) => void;
}) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-2)' }}>
      {items.map((item) => (
        <label key={item.key} style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
          <input type="checkbox" checked={value.includes(item.key)}
            onChange={(event) => onChange(event.target.checked
              ? [...value, item.key]
              : value.filter((key) => key !== item.key))} />
          {item.label}
        </label>
      ))}
    </div>
  );
}

export function AccessRequestDialog({
  open, opt, ar, profileTypeCodes, profileSiteIds, reason, setReason,
  roleCodes, setRoleCodes, typeCodes, setTypeCodes, siteIds, setSiteIds,
  capabilityKeys, setCapabilityKeys, chosen, createNeedsType, pending, confirming, onClose, onSubmit, onConfirm, onBack, refusal,
}: {
  open: boolean;
  opt: AccessRequestOptions | undefined;
  ar: boolean;
  profileTypeCodes: string[];
  profileSiteIds: string[];
  reason: string;
  setReason: (value: string) => void;
  roleCodes: string[]; setRoleCodes: (value: string[]) => void;
  typeCodes: string[]; setTypeCodes: (value: string[]) => void;
  siteIds: string[]; setSiteIds: (value: string[]) => void;
  capabilityKeys: string[]; setCapabilityKeys: (value: string[]) => void;
  chosen: number;
  createNeedsType: boolean;
  pending: boolean;
  confirming: boolean;
  onClose: () => void;
  onSubmit: () => void;
  onConfirm: () => void;
  onBack: () => void;
  /** The sentences for the parts of the ask the server refused, when the request was refused. */
  refusal?: { [field: string]: string } | undefined;
}) {
  const { t } = useTranslation();
  if (!open || !opt) return null;
  const typeLabel = (code: string) => t(`docTypes.${code}`, {
    defaultValue: opt.types.find((item: PayloadDto) => item.code === code)?.[ar ? 'nameAr' : 'nameEn'] ?? code,
  });
  return (
    <Dialog title={t('req.requestTitle')} onClose={onClose} actions={confirming ? <>
      <Button variant="ghost" disabled={pending} onClick={onBack}>{t('common.cancel')}</Button>
      <Button loading={pending} onClick={onConfirm}>{t('common.confirm')}</Button>
    </> : <>
      <Button variant="ghost" disabled={pending} onClick={onClose}>{t('common.cancel')}</Button>
      <Button disabled={reason.trim().length < 3 || chosen === 0 || createNeedsType}
        loading={pending} onClick={onSubmit}>{t('req.send')}</Button>
    </>}>
      <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
        {confirming && (
          <div className="field__hint" role="status">
            {t('req.send')}: {reason.trim()}
          </div>
        )}
        <Textarea label={t('req.reason')} hint={t('req.reasonHint')} value={reason} error={refusal?.reason}
          onChange={(event) => setReason(event.target.value)} minLength={3} maxLength={500} required />
        <RefusedGroups refusal={refusal} t={t} />
        <Checks items={opt.roles.map((role: string) => ({ key: role, label: t(`roles.${role}`, { defaultValue: role }) }))}
          value={roleCodes} onChange={setRoleCodes} />
        <Checks items={opt.types.filter((item: PayloadDto) => !profileTypeCodes.includes(item.code))
          .map((item: PayloadDto) => ({ key: item.code, label: typeLabel(item.code) }))}
          value={typeCodes} onChange={setTypeCodes} />
        <Checks items={opt.sites.filter((site: PayloadDto) => !profileSiteIds.includes(site.id))
          .map((site: PayloadDto) => ({ key: site.id, label: `${site.code} · ${ar ? site.nameAr : site.nameEn}` }))}
          value={siteIds} onChange={setSiteIds} />
        <Checks items={(opt.capabilities ?? []).filter((capability: PayloadDto) => capability.key !== 'documents.create')
          .map((capability: PayloadDto) => ({ key: capability.key, label: t(`capabilities.name.${capability.key}`, { defaultValue: capability.key }) }))}
          value={capabilityKeys} onChange={setCapabilityKeys} />
        {chosen === 0 && <div className="field__hint">{t('req.nothingChosen')}</div>}
        {createNeedsType && (
          <div className="field__hint" role="status" data-create-needs-type="true">
            {t('req.createNeedsType')}
          </div>
        )}
      </div>
    </Dialog>
  );
}
