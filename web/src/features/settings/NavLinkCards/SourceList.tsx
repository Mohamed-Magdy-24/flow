import { useTranslation } from 'react-i18next';
import { Badge, Button, Disclosure, EmptyState, Input, Select } from '../../../design-system/components';
import type { IntegrationDetail, IntegrationSource } from '../../../shared/api/types';
import { DestinationGateBadge, useDestinationStatus } from '../destinations/DestinationGate';
import { DestinationSelect } from '../destinations/DestinationSelect';
import { DestinationStatus, type DestinationRefDto } from '../destinations/destinationDto';

export function SourceList({
  integration,
  items,
  testResult,
  testPending,
  testingId,
  isAdmin,
  destinationRefs,
  onTest,
}: {
  integration: IntegrationDetail;
  items: IntegrationSource[];
  testResult: {[key: string]: string};
  testPending: boolean;
  testingId: string | undefined;
  isAdmin: boolean;
  destinationRefs: { [sourceId: string]: DestinationRefDto };
  onTest: (id: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <p className="integrations__hint">{t('link.sourcesHint')}</p>
      {items.length === 0 ? <EmptyState title={t('link.noSources')} /> : (
        <ul className="integrations__endpoints">
          {items.map((source) => (
            <SourceRow key={source.id} integration={integration} source={source}
              result={testResult[source.id]} testPending={testPending && testingId === source.id}
              isAdmin={isAdmin} destinationRef={destinationRefs[source.id]}
              onTest={() => onTest(source.id)} />
          ))}
        </ul>
      )}
    </>
  );
}

function SourceRow({
  integration,
  source: s,
  result,
  testPending,
  isAdmin,
  destinationRef,
  onTest,
}: {
  integration: IntegrationDetail;
  source: IntegrationSource;
  result: string | undefined;
  testPending: boolean;
  isAdmin: boolean;
  destinationRef: DestinationRefDto | undefined;
  onTest: () => void;
}) {
  const { t } = useTranslation();
  const destinationStatus = useDestinationStatus(isAdmin, s.serviceUrl, destinationRef);
  const blocked = destinationStatus !== undefined && destinationStatus !== DestinationStatus.Approved;
  return (
    <li>
      <span>{s.name}</span>
      <span dir="ltr" className="integrations__code">{`${s.serviceUrl}/${s.entitySet}`}</span>
      <span className="integrations__code">{t('link.keyedOn', { field: s.keyField })}</span>
      {s.hasSecret && <Badge tone="info">{t('integrations.hasSecret')}</Badge>}
      <DestinationGateBadge isAdmin={isAdmin} url={s.serviceUrl} sessionRef={destinationRef} />
      <span className="integrations__code">{t(`link.auth${s.authMode === 'basic' ? 'Basic' : s.authMode === 'ntlm' ? 'Ntlm' : s.authMode === 'bearer' ? 'Bearer' : 'None'}`)}{s.authUsername ? ` · ${s.authUsername}` : ''}</span>
      {integration.mine && (
        <Button type="button" variant="secondary" disabled={blocked} loading={testPending} onClick={onTest}>
          {t('link.testSource')}
        </Button>
      )}
      {result && <span className="integrations__hint">{result}</span>}
      {s.urlWarning && <span className="integrations__hint">{s.urlWarning}</span>}
    </li>
  );
}

export function SourceForm({
  integration,
  isAdmin,
  form,
  setForm,
  pending,
  onAdd,
}: {
  integration: IntegrationDetail;
  isAdmin: boolean;
  form: {[key: string]: string};
  setForm: (next: {[key: string]: string}) => void;
  pending: boolean;
  onAdd: () => void;
}) {
  const { t } = useTranslation();
  if (!integration.mine) return null;
  const set = (key: string, value: string) => setForm({ ...form, [key]: value });
  // A source that already carries advanced values opens that section, so nothing is hidden.
  const advancedFilled = ['keyField', 'top', 'filter', 'authDomain', 'archiveTitleField', 'archiveDateField', 'archiveTypeField']
    .some((key) => (form[key] ?? '').trim().length > 0);
  return (
    <form className="integrations__grid" onSubmit={(e) => { e.preventDefault(); onAdd(); }}>
      <Input label={t('link.sourceName')} value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={120} required />
      <DestinationSelect isAdmin={isAdmin} value={form.serviceUrl ?? ''} onPick={(serviceUrl) => set('serviceUrl', serviceUrl)} />
      <Input label={t('link.serviceUrl')} hint={t('link.serviceUrlHint')} value={form.serviceUrl} onChange={(e) => set('serviceUrl', e.target.value)} dir="ltr" required />
      <Input label={t('link.entitySet')} value={form.entitySet} onChange={(e) => set('entitySet', e.target.value)} dir="ltr" required />
      <Select label={t('link.authMode')} hint={t('link.authModeHint')} required value={form.authMode} onChange={(e) => set('authMode', e.target.value)}>
        <option value="basic">{t('link.authBasic')}</option>
        <option value="ntlm">{t('link.authNtlm')}</option>
        <option value="bearer">{t('link.authBearer')}</option>
        <option value="none">{t('link.authNone')}</option>
      </Select>
      {(form.authMode === 'basic' || form.authMode === 'ntlm') && (
        <Input label={t('link.authUsername')} value={form.authUsername} onChange={(e) => set('authUsername', e.target.value)} dir="ltr" maxLength={200} required />
      )}
      {form.authMode !== 'none' && (
        <Input label={t(form.authMode === 'basic' ? 'link.authSecretBasic' : form.authMode === 'ntlm' ? 'link.authSecretNtlm' : 'link.authSecretBearer')}
          hint={form.authMode === 'basic' ? t('link.authSecretBasicHint') : t('integrations.secretHint')} type="password" value={form.secret} onChange={(e) => set('secret', e.target.value)} dir="ltr" required />
      )}
      <Disclosure open={advancedFilled}>
        <Input label={t('link.keyField')} hint={t('link.keyFieldHint')} value={form.keyField} onChange={(e) => set('keyField', e.target.value)} dir="ltr" maxLength={60} optional />
        <Input label={t('link.top')} value={form.top} onChange={(e) => set('top', e.target.value)} dir="ltr" optional />
        {form.authMode === 'ntlm' && <Input label={t('link.authDomain')} hint={t('link.authDomainHint')} value={form.authDomain} onChange={(e) => set('authDomain', e.target.value)} dir="ltr" maxLength={200} optional />}
        <Input label={t('link.filter')} hint={t('link.filterHint')} value={form.filter} onChange={(e) => set('filter', e.target.value)} dir="ltr" maxLength={2000} optional />
        <Input label={t('link.archiveTitleField')} hint={t('link.archiveFieldsHint')} value={form.archiveTitleField} onChange={(e) => set('archiveTitleField', e.target.value)} dir="ltr" maxLength={80} optional />
        <Input label={t('link.archiveDateField')} value={form.archiveDateField} onChange={(e) => set('archiveDateField', e.target.value)} dir="ltr" maxLength={80} optional />
        <Input label={t('link.archiveTypeField')} value={form.archiveTypeField} onChange={(e) => set('archiveTypeField', e.target.value)} dir="ltr" maxLength={80} optional />
      </Disclosure>
      <Button type="submit" loading={pending}>{t('common.add')}</Button>
    </form>
  );
}
