import { useTranslation } from 'react-i18next';
import { Badge, Button, EmptyState, Input, Select } from '../../../design-system/components';
import type { IntegrationDetail, IntegrationSource } from '../../../shared/api/types';

export function SourceList({
  integration,
  items,
  testResult,
  testPending,
  testingId,
  onTest,
}: {
  integration: IntegrationDetail;
  items: IntegrationSource[];
  testResult: {[key: string]: string};
  testPending: boolean;
  testingId: string | undefined;
  onTest: (id: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <p className="integrations__hint">{t('link.sourcesHint')}</p>
      {items.length === 0 ? <EmptyState title={t('link.noSources')} /> : (
        <ul className="integrations__endpoints">
          {items.map((s) => (
            <li key={s.id}>
              <span>{s.name}</span>
              <span dir="ltr" className="integrations__code">{`${s.serviceUrl}/${s.entitySet}`}</span>
              <span className="integrations__code">{t('link.keyedOn', { field: s.keyField })}</span>
              {s.hasSecret && <Badge tone="info">{t('integrations.hasSecret')}</Badge>}
              <span className="integrations__code">{t(`link.auth${s.authMode === 'basic' ? 'Basic' : s.authMode === 'ntlm' ? 'Ntlm' : s.authMode === 'bearer' ? 'Bearer' : 'None'}`)}{s.authUsername ? ` · ${s.authUsername}` : ''}</span>
              {integration.mine && (
                <Button type="button" variant="secondary" loading={testPending && testingId === s.id} onClick={() => onTest(s.id)}>
                  {t('link.testSource')}
                </Button>
              )}
              {testResult[s.id] && <span className="integrations__hint">{testResult[s.id]}</span>}
              {s.urlWarning && <span className="integrations__hint">{s.urlWarning}</span>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function SourceForm({
  integration,
  form,
  setForm,
  pending,
  onAdd,
}: {
  integration: IntegrationDetail;
  form: {[key: string]: string};
  setForm: (next: {[key: string]: string}) => void;
  pending: boolean;
  onAdd: () => void;
}) {
  const { t } = useTranslation();
  if (!integration.mine) return null;
  const set = (key: string, value: string) => setForm({ ...form, [key]: value });
  return (
    <form className="integrations__grid" onSubmit={(e) => { e.preventDefault(); onAdd(); }}>
      <Input label={t('link.sourceName')} value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={120} required />
      <Input label={t('link.serviceUrl')} hint={t('link.serviceUrlHint')} value={form.serviceUrl} onChange={(e) => set('serviceUrl', e.target.value)} dir="ltr" required />
      <Input label={t('link.entitySet')} value={form.entitySet} onChange={(e) => set('entitySet', e.target.value)} dir="ltr" required />
      <Input label={t('link.keyField')} hint={t('link.keyFieldHint')} value={form.keyField} onChange={(e) => set('keyField', e.target.value)} dir="ltr" maxLength={60} />
      <Input label={t('link.filter')} hint={t('link.filterHint')} value={form.filter} onChange={(e) => set('filter', e.target.value)} dir="ltr" maxLength={2000} />
      <Input label={t('link.top')} value={form.top} onChange={(e) => set('top', e.target.value)} dir="ltr" />
      <Select label={t('link.authMode')} hint={t('link.authModeHint')} value={form.authMode} onChange={(e) => set('authMode', e.target.value)}>
        <option value="basic">{t('link.authBasic')}</option>
        <option value="ntlm">{t('link.authNtlm')}</option>
        <option value="bearer">{t('link.authBearer')}</option>
        <option value="none">{t('link.authNone')}</option>
      </Select>
      {(form.authMode === 'basic' || form.authMode === 'ntlm') && (
        <Input label={t('link.authUsername')} value={form.authUsername} onChange={(e) => set('authUsername', e.target.value)} dir="ltr" maxLength={200} required />
      )}
      {form.authMode === 'ntlm' && <Input label={t('link.authDomain')} hint={t('link.authDomainHint')} value={form.authDomain} onChange={(e) => set('authDomain', e.target.value)} dir="ltr" maxLength={200} />}
      {form.authMode !== 'none' && (
        <Input label={t(form.authMode === 'basic' ? 'link.authSecretBasic' : form.authMode === 'ntlm' ? 'link.authSecretNtlm' : 'link.authSecretBearer')}
          hint={t('integrations.secretHint')} type="password" value={form.secret} onChange={(e) => set('secret', e.target.value)} dir="ltr" required />
      )}
      <Input label={t('link.archiveTitleField')} hint={t('link.archiveFieldsHint')} value={form.archiveTitleField} onChange={(e) => set('archiveTitleField', e.target.value)} dir="ltr" maxLength={80} />
      <Input label={t('link.archiveDateField')} value={form.archiveDateField} onChange={(e) => set('archiveDateField', e.target.value)} dir="ltr" maxLength={80} />
      <Input label={t('link.archiveTypeField')} value={form.archiveTypeField} onChange={(e) => set('archiveTypeField', e.target.value)} dir="ltr" maxLength={80} />
      <Button type="submit" loading={pending}>{t('common.add')}</Button>
    </form>
  );
}
