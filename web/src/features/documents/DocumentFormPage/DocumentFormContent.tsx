import { useTranslation } from 'react-i18next';
import type { FormEvent, Dispatch, SetStateAction } from 'react';
import { Button, Card, Input, Select, Textarea } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import type { DocumentType, FormField, Profile } from '../../../shared/api/types';
import { DateField } from '../../../shared/DateField';
import { KeyboardNextBar } from '../../../shared/keyboard/KeyboardNextBar';
import { PersonSelect } from '../PersonSelect';
import type { Values } from './Values';
type Errors = {[key: string]: string};

function DocumentTypeFields({ editing, typeCode, onTypeChange, siteId, setSiteId, onBehalf, setOnBehalf, types, profile, draftRestored, canCreateOnBehalf }: {
  editing: boolean; typeCode: string; onTypeChange: (value: string) => void; siteId: string; setSiteId: (value: string) => void;
  onBehalf: string; setOnBehalf: (value: string) => void; types: DocumentType[]; profile: Profile | null; draftRestored: boolean; canCreateOnBehalf: boolean;
}) {
  const { t, i18n } = useTranslation();
  return <>
    {!editing && <>
      <Select label={t('documents.chooseType')} value={typeCode} onChange={(e) => onTypeChange(e.target.value)} required>
        <option value="" disabled>{t('common.choose')}</option>
        {types.map((item) => <option key={item.id} value={item.code}>{t(`docTypes.${item.code}`, { defaultValue: i18n.language === 'ar' ? item.nameAr : item.nameEn })}</option>)}
      </Select>
      <Select label={t('documents.chooseFactory')} value={siteId} onChange={(e) => setSiteId(e.target.value)} required>
        {profile?.sites.map((site) => <option key={site.id} value={site.id}>{i18n.language === 'ar' ? site.nameAr : site.nameEn}</option>)}
      </Select>
      {canCreateOnBehalf && <PersonSelect label={t('granular.onBehalf')} value={onBehalf} onChange={setOnBehalf} />}
    </>}
    {draftRestored && !editing && <div className="field__hint" role="status">{t('documents.draftRestored')}</div>}
  </>;
}

function CustodyChoice({ custody, setCustody }: { custody: boolean; setCustody: (value: boolean) => void }) {
  const { t } = useTranslation();
  return <div>
    <label style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', fontSize: 'var(--text-sm)' }}>
      <input type="checkbox" checked={custody} onChange={(event) => setCustody(event.target.checked)} />
      {t('documents.custody.label')}
    </label>
    <div className="field__hint">{t('documents.custody.hint')}</div>
  </div>;
}

function DocumentAnswerFields({ type, fields, summary, setSummary, amount, setAmount, currency, setCurrency, values, setValues, errors, setErrors }: {
  type: DocumentType; fields: FormField[]; summary: string; setSummary: (value: string) => void; amount: string; setAmount: (value: string) => void;
  currency: string; setCurrency: (value: string) => void; values: Values; setValues: Dispatch<SetStateAction<Values>>;
  errors: Errors; setErrors: Dispatch<SetStateAction<Errors>>;
}) {
  const { t, i18n } = useTranslation();
  const label = (field: FormField) => {
    const own = i18n.language === 'ar' ? field.labelAr ?? field.labelEn : field.labelEn ?? field.labelAr;
    return own ?? t(field.labelKey ?? `custom.${field.key}`, { defaultValue: field.labelEn ?? field.labelAr ?? field.key });
  };
  const setField = (key: string, value: string) => setValues((previous) => ({ ...previous, [key]: value }));
  return <>
    <Input label={t('common.summary')} value={summary} onChange={(e) => setSummary(e.target.value)} minLength={3} maxLength={300} required error={errors.summary} />
    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 'var(--space-4)' }}>
      <Input label={t('common.amount')} inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setErrors((previous) => ({ ...previous, amount: '' })); }} required={type.formSchema.amountRequired} optional={!type.formSchema.amountRequired} error={errors.amount} />
      <Input label={t('common.currency')} value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} maxLength={3} optional error={errors.currency} />
    </div>
    {fields.map((field) => {
      const common = { label: label(field), value: values[field.key] ?? '', required: field.required, optional: !field.required, error: errors[field.key] };
      if (field.type === 'longtext') return <Textarea key={field.key} {...common} onChange={(e) => setField(field.key, e.target.value)} />;
      if (field.type === 'select') return <Select key={field.key} {...common} onChange={(e) => setField(field.key, e.target.value)}>
        <option value="" disabled />{field.options?.map((option) => <option key={option} value={option}>{t(`forms.options.${option}`, { defaultValue: option })}</option>)}
      </Select>;
      if (field.type === 'date') return <DateField key={field.key} {...common} onChange={(iso) => setField(field.key, iso)} />;
      return <Input key={field.key} {...common} type="text" inputMode={field.type === 'number' ? 'decimal' : undefined} maxLength={field.maxLength} onChange={(e) => setField(field.key, e.target.value)} />;
    })}
  </>;
}

export function DocumentFormContent(props: {
  editing: boolean; typeCode: string; siteId: string; onBehalf: string; types: DocumentType[]; type?: DocumentType; profile: Profile | null;
  summary: string; amount: string; currency: string; custody: boolean; values: Values; errors: Errors; draftRestored: boolean; savePending: boolean;
  onTypeChange: (value: string) => void; setSiteId: (value: string) => void; setOnBehalf: (value: string) => void; setSummary: (value: string) => void;
  setAmount: (value: string) => void; setCurrency: (value: string) => void; setCustody: (value: boolean) => void; setValues: Dispatch<SetStateAction<Values>>; setErrors: Dispatch<SetStateAction<Errors>>;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void; onSubmitDocument: () => void; canCreateOnBehalf: boolean; fields: FormField[];
}) {
  const { t } = useTranslation();
  const { editing, typeCode, siteId, onBehalf, types, type, profile, summary, amount, currency, values, errors, draftRestored, savePending } = props;
  return <>
    <PageHeader title={editing ? t('actions.edit') : t('documents.newTitle')} subtitle={typeCode ? t('documents.formCode', { code: typeCode }) : undefined} />
    <Card><form onSubmit={props.onSubmit} noValidate style={{ display: 'grid', gap: 'var(--space-5)', maxWidth: '40rem' }}>
      <DocumentTypeFields editing={editing} typeCode={typeCode} onTypeChange={props.onTypeChange} siteId={siteId} setSiteId={props.setSiteId} onBehalf={onBehalf} setOnBehalf={props.setOnBehalf} types={types} profile={profile} draftRestored={draftRestored} canCreateOnBehalf={props.canCreateOnBehalf} />
      {type && <>
        <DocumentAnswerFields type={type} fields={props.fields} summary={summary} setSummary={props.setSummary} amount={amount} setAmount={props.setAmount} currency={currency} setCurrency={props.setCurrency} values={values} setValues={props.setValues} errors={errors} setErrors={props.setErrors} />
        {/* His 17.7: the choice is made here, on upload, and only for a paper that carries money. */}
        {!editing && type.formSchema.amountRequired && <CustodyChoice custody={props.custody} setCustody={props.setCustody} />}
        <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
          <Button type="submit" variant="secondary" loading={savePending}>{t('documents.saveDraft')}</Button>
          <Button type="button" loading={savePending} onClick={props.onSubmitDocument}>{t('documents.saveAndSubmit')}</Button>
        </div>
        {(type.minAttachments ?? 0) > 0 && <div className="field__hint">{t('docadmin.needsAttachments', { count: type.minAttachments })}</div>}
      </>}
      <KeyboardNextBar />
    </form></Card>
  </>;
}
