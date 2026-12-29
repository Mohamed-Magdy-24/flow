import { useTranslation } from 'react-i18next';
import { Button, EmptyState, Input, Select, Table, Textarea, type Column } from '../../../design-system/components';
import type { AdminDocType, IntegrationDetail } from '../../../shared/api/types';
import { PushRule } from './PushRule';
import { fieldMapText } from './FieldMapText';

export function PushRulesList({ rules }: { rules: PushRule[] }) {
  const { t } = useTranslation();
  const columns: Column<PushRule>[] = [
    { key: 'type', header: t('common.type'), render: (r) => r.typeCode ?? '' },
    { key: 'status', header: t('link.status'), render: (r) => r.triggerStatusCode ?? '' },
    { key: 'field', header: t('link.referenceField'), render: (r) => r.referenceField ?? '' },
    { key: 'set', header: t('link.recordSet'), render: (r) => <span dir="ltr">{r.targetEntitySet ?? ''}</span> },
    { key: 'code', header: t('link.codeField'), render: (r) => <span dir="ltr">{r.codeResponseField ?? '—'}</span> },
    { key: 'map', header: t('link.fieldMap'), render: (r) => <span dir="ltr">{fieldMapText(r.fieldMap)}</span> },
  ];
  return rules.length === 0 ? <EmptyState title={t('link.noRules')} /> : (
    <Table columns={columns} rows={rules} rowKey={(r) => r.id} />
  );
}

export function PushRuleForm({
  integration,
  lang,
  types,
  sources,
  form,
  setForm,
  statuses,
  referenceFields,
  ready,
  addPending,
  runPending,
  onAdd,
  onRun,
}: {
  integration: IntegrationDetail;
  lang: string;
  types: AdminDocType[];
  sources: { id: string; name: string }[];
  form: {[key: string]: string};
  setForm: (next: {[key: string]: string}) => void;
  statuses: { code: string; label: string }[];
  referenceFields: { key: string; labelEn?: string }[];
  ready: boolean;
  addPending: boolean;
  runPending: boolean;
  onAdd: () => void;
  onRun: () => void;
}) {
  const { t } = useTranslation();
  const set = (key: string, value: string) => setForm({ ...form, [key]: value });
  if (!integration.mine) return null;
  return (
    <>
      <form className="integrations__grid" onSubmit={(e) => { e.preventDefault(); onAdd(); }}>
        <Select label={t('common.type')} value={form.typeCode} onChange={(e) => setForm({ ...form, typeCode: e.target.value, statusCode: '', referenceField: '' })} required>
          <option value="">—</option>
          {types.map((x) => <option key={x.code} value={x.code}>{`${x.code} · ${lang === 'ar' ? x.nameAr : x.nameEn}`}</option>)}
        </Select>
        <Select label={t('link.status')} hint={t('link.statusHint')} value={form.statusCode} onChange={(e) => set('statusCode', e.target.value)} required>
          <option value="">—</option>
          {statuses.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}
        </Select>
        <Select label={t('link.referenceField')} hint={t('link.referenceFieldHint')} value={form.referenceField} onChange={(e) => set('referenceField', e.target.value)} required>
          <option value="">—</option>
          {referenceFields.map((f) => <option key={f.key} value={f.key}>{f.labelEn ?? f.key}</option>)}
        </Select>
        {referenceFields.length === 0 && form.typeCode !== '' && <p className="integrations__hint">{t('link.noReferenceField')}</p>}
        <Select label={t('link.source')} value={form.sourceId} onChange={(e) => set('sourceId', e.target.value)} required>
          <option value="">—</option>
          {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <Input label={t('link.recordSet')} hint={t('link.recordSetHint')} value={form.targetEntitySet} onChange={(e) => set('targetEntitySet', e.target.value)} dir="ltr" maxLength={120} required />
        <Input label={t('link.codeField')} optional hint={t('link.codeFieldHint')} value={form.codeResponseField} onChange={(e) => set('codeResponseField', e.target.value)} dir="ltr" maxLength={200} />
        <Select label={t('link.updateMethod')} optional hint={t('link.updateMethodHint')} value={form.updateMethod} onChange={(e) => set('updateMethod', e.target.value)}>
          {['MERGE', 'PATCH', 'PUT'].map((m) => <option key={m} value={m}>{m}</option>)}
        </Select>
        <Textarea label={t('link.fieldMap')} optional hint={t('link.fieldMapHint')} value={form.fieldMap} onChange={(e) => set('fieldMap', e.target.value)} dir="ltr" rows={4} />
        <Button type="submit" loading={addPending} disabled={!ready}>{t('link.addRule')}</Button>
      </form>
      <div className="integrations__row">
        <Button variant="secondary" loading={runPending} onClick={onRun}>{t('link.pushNow')}</Button>
        <span className="integrations__hint">{t('link.pushNowHint')}</span>
      </div>
    </>
  );
}
