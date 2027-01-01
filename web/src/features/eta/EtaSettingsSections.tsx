import type { TFunction } from 'i18next';
import { Badge, Button, Card, EmptyState, Input, SingleNameInput, PasswordInput, Select, Table, type Column } from '../../design-system/components';
import { isKnownSubtype, subtypesFor } from './etaTaxSubtypes';
import type { EtaTaxCode } from '../../shared/api/types';
import type { EtaFormState } from './EtaSettingsModel';

const TAX_CODES = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'] as const;

export function EtaIdentityCard({
  t,
  form,
  setForm,
  errors,
  savePending,
  hasClientSecret,
  onSave,
}: {
  t: TFunction;
  form: EtaFormState;
  setForm: (next: EtaFormState) => void;
  errors: {[key: string]: string};
  savePending: boolean;
  hasClientSecret: boolean;
  onSave: () => void;
}) {
  return (
    <Card title={t('eta.identityTitle')}>
      <form onSubmit={(event) => { event.preventDefault(); onSave(); }} className="eta__grid">
        <Input label={t('eta.rin')} hint={t('eta.rinHint')} value={form.rin} onChange={(event) => setForm({ ...form, rin: event.target.value })} inputMode="numeric" maxLength={9} required error={errors.rin} dir="ltr" />
        <Input label={t('eta.registeredName')} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} maxLength={200} required error={errors.name} />
        <Input label={t('eta.activityCode')} hint={t('eta.activityCodeHint')} value={form.activityCode} onChange={(event) => setForm({ ...form, activityCode: event.target.value })} inputMode="numeric" maxLength={4} required error={errors.activityCode} dir="ltr" />
        <Input label={t('eta.branchId')} hint={t('eta.branchIdHint')} value={form.branchId} onChange={(event) => setForm({ ...form, branchId: event.target.value })} maxLength={10} required error={errors.branchId} dir="ltr" />
        <Input label={t('eta.serialPrefix')} hint={t('eta.serialPrefixHint')} value={form.serialPrefix} onChange={(event) => setForm({ ...form, serialPrefix: event.target.value })} maxLength={10} dir="ltr" optional />
        <Input label={t('eta.governate')} value={form.governate} onChange={(event) => setForm({ ...form, governate: event.target.value })} maxLength={100} required error={errors['address.governate']} />
        <Input label={t('eta.regionCity')} value={form.regionCity} onChange={(event) => setForm({ ...form, regionCity: event.target.value })} maxLength={100} required error={errors['address.regionCity']} />
        <Input label={t('eta.street')} value={form.street} onChange={(event) => setForm({ ...form, street: event.target.value })} maxLength={200} required error={errors['address.street']} />
        <Input label={t('eta.buildingNumber')} value={form.buildingNumber} onChange={(event) => setForm({ ...form, buildingNumber: event.target.value })} maxLength={50} required error={errors['address.buildingNumber']} />
        <Input label={t('eta.postalCode')} value={form.postalCode} onChange={(event) => setForm({ ...form, postalCode: event.target.value })} maxLength={20} dir="ltr" optional />
        <Input label={t('eta.landmark')} value={form.landmark} onChange={(event) => setForm({ ...form, landmark: event.target.value })} maxLength={200} optional />
        <Select label={t('eta.environment')} hint={t('eta.environmentHint')} required value={form.environment} onChange={(event) => setForm({ ...form, environment: event.target.value as EtaFormState['environment'] })}>
          <option value="preproduction">{t('eta.preproduction')}</option>
          <option value="production">{t('eta.production')}</option>
        </Select>
        <Input label={t('eta.clientId')} hint={t('eta.clientIdHint')} value={form.clientId} onChange={(event) => setForm({ ...form, clientId: event.target.value })} maxLength={200} dir="ltr" optional />
        <PasswordInput label={t('eta.clientSecret')} hint={hasClientSecret ? t('eta.clientSecretStored') : t('eta.clientSecretHint')} value={form.clientSecret} onChange={(event) => setForm({ ...form, clientSecret: event.target.value })} maxLength={4000} showLabel={t('common.showPassword')} hideLabel={t('common.hidePassword')} autoComplete="new-password" optional />
        <Input label={t('eta.verificationUrl')} hint={t('eta.verificationUrlHint')} value={form.verificationUrlTemplate} onChange={(event) => setForm({ ...form, verificationUrlTemplate: event.target.value })} maxLength={500} dir="ltr" optional />
      </form>
      <div className="eta__actions">
        <Button loading={savePending} onClick={onSave}>{t('common.save')}</Button>
        {hasClientSecret && <Badge tone="success">{t('eta.secretStored')}</Badge>}
      </div>
    </Card>
  );
}

export function EtaRatesCard({
  t,
  i18nLanguage,
  rows,
  code,
  setCode,
  codeError,
  savePending,
  removePending,
  onSave,
  onRemove,
}: {
  t: TFunction;
  i18nLanguage: string;
  rows: EtaTaxCode[];
  code: { code: string; subtype: string; nameEn: string; nameAr: string; rate: string; active: boolean };
  setCode: (next: { code: string; subtype: string; nameEn: string; nameAr: string; rate: string; active: boolean }) => void;
  codeError: string;
  savePending: boolean;
  removePending: boolean;
  onSave: () => void;
  onRemove: (row: EtaTaxCode) => void;
}) {
  const columns: Column<EtaTaxCode>[] = [
    { key: 'code', header: t('eta.code'), render: (row) => <span dir="ltr">{row.code}{row.subtype ? ` / ${row.subtype}` : ''}</span> },
    { key: 'name', header: t('eta.name'), render: (row) => (i18nLanguage === 'ar' ? row.nameAr : row.nameEn) },
    { key: 'rate', header: t('eta.rate'), render: (row) => <span dir="ltr">{Number(row.rate).toFixed(2)}%</span> },
    { key: 'active', header: t('common.status'), render: (row) => <Badge tone={row.active ? 'success' : 'neutral'}>{row.active ? t('common.active') : t('common.inactive')}</Badge> },
    { key: 'remove', header: '', render: (row) => <Button size="sm" variant="ghost" loading={removePending} onClick={() => onRemove(row)}>{t('common.delete')}</Button> },
  ];
  return (
    <Card title={t('eta.ratesTitle')}>
      <p className="eta__hint">{t('eta.ratesHint')}</p>
      {rows.length > 0 ? <Table columns={columns} rows={rows} rowKey={(row) => `${row.code}:${row.subtype}`} /> : <EmptyState title={t('eta.noRates')} body={t('eta.noRatesBody')} />}
      <form className="eta__grid eta__grid--code" onSubmit={(event) => { event.preventDefault(); onSave(); }}>
        <Select label={t('eta.code')} value={code.code} onChange={(event) => setCode({ ...code, code: event.target.value })}>
          {TAX_CODES.map((taxCode) => <option key={taxCode} value={taxCode}>{taxCode} · {t(`eta.tax.${taxCode}`, { defaultValue: taxCode })}</option>)}
        </Select>
        <Select label={t('eta.subtype')} hint={t('eta.subtypeHint')} value={code.subtype} onChange={(event) => setCode({ ...code, subtype: event.target.value })} optional>
          <option value="">—</option>
          {subtypesFor(code.code).map((subtype) => <option key={subtype.code} value={subtype.code}>{subtype.code} · {i18nLanguage === 'ar' ? subtype.ar : subtype.en}</option>)}
          {/* A subtype the authority has added since this list was taken is still shown and kept. */}
          {code.subtype !== '' && !isKnownSubtype(code.subtype) && <option value={code.subtype}>{code.subtype}</option>}
        </Select>
        <SingleNameInput label={t('common.name')} value={code} onChange={(next) => setCode({ ...code, ...next })} maxLength={120} required />
        <Input label={t('eta.rate')} hint={t('eta.rateHint')} value={code.rate} onChange={(event) => setCode({ ...code, rate: event.target.value })} inputMode="decimal" dir="ltr" required />
        <div className="eta__actions"><Button type="submit" loading={savePending}>{t('eta.addRate')}</Button></div>
      </form>
      {codeError && <p className="eta__error">{codeError}</p>}
    </Card>
  );
}
