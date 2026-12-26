import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState, Input, Select, Table, Textarea, useToast, type Column } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import type { AdminDocType, IntegrationDetail, IntegrationSource } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';

export function SourcesCard({ integration }: { integration: IntegrationDetail }) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const sources = useQuery({ queryKey: ['integration-sources', integration.id], queryFn: () => queries.integrationSources(integration.id) });
  const [form, setForm] = useState({
    name: '', serviceUrl: '', entitySet: '', filter: '', keyField: 'No', top: '100', secret: '',
    authMode: 'basic' as 'none' | 'bearer' | 'basic' | 'ntlm', authUsername: '', authDomain: '',
    archiveTitleField: '', archiveDateField: '', archiveTypeField: '',
  });
  const [testResult, setTestResult] = useState<Record<string, string>>({});
  const testSource = useMutation({
    mutationFn: (sourceId: string) => queries.testIntegrationSource(integration.id, sourceId),
    onSuccess: (r, sourceId) => setTestResult((prev) => ({ ...prev, [sourceId]: r.message })),
    onError: (e, sourceId) => setTestResult((prev) => ({ ...prev, [sourceId]: apiError(e) })),
  });

  const add = useMutation({
    mutationFn: () =>
      queries.addIntegrationSource(integration.id, {
        kind: 'odata',
        name: form.name.trim(),
        serviceUrl: form.serviceUrl.trim(),
        entitySet: form.entitySet.trim(),
        filter: form.filter.trim() || null,
        keyField: form.keyField.trim() || 'id',
        top: Number(form.top) || 100,
        headers: {},
        secret: form.authMode === 'none' ? null : form.secret || null,
        authMode: form.authMode,
        authUsername: form.authUsername.trim() || null,
        authDomain: form.authDomain.trim() || null,
        archiveTitleField: form.archiveTitleField.trim() || null,
        archiveDateField: form.archiveDateField.trim() || null,
        archiveTypeField: form.archiveTypeField.trim() || null,
      }),
    onSuccess: async (saved) => {
      setForm({ name: '', serviceUrl: '', entitySet: '', filter: '', keyField: 'No', top: '100', secret: '', authMode: 'basic', authUsername: '', authDomain: '', archiveTitleField: '', archiveDateField: '', archiveTypeField: '' });
      toast('success', saved.warning ?? t('settings.saved'));
      await queryClient.invalidateQueries({ queryKey: ['integration-sources', integration.id] });
      await queryClient.invalidateQueries({ queryKey: ['integration', integration.id] });
    },
    onError: (e) => toast('error', apiError(e)),
  });

  const items: IntegrationSource[] = sources.data?.items ?? [];
  return (
    <Card title={t('link.sources')}>
      <p className="integrations__hint">{t('link.sourcesHint')}</p>
      {items.length === 0 ? (
        <EmptyState title={t('link.noSources')} />
      ) : (
        <ul className="integrations__endpoints">
          {items.map((s) => (
            <li key={s.id}>
              <span>{s.name}</span>
              <span dir="ltr" className="integrations__code">{`${s.serviceUrl}/${s.entitySet}`}</span>
              <span className="integrations__code">{t('link.keyedOn', { field: s.keyField })}</span>
              {s.hasSecret && <Badge tone="info">{t('integrations.hasSecret')}</Badge>}
              <span className="integrations__code">{t(`link.auth${s.authMode === 'basic' ? 'Basic' : s.authMode === 'ntlm' ? 'Ntlm' : s.authMode === 'bearer' ? 'Bearer' : 'None'}`)}{s.authUsername ? ` · ${s.authUsername}` : ''}</span>
              {integration.mine && (
                <Button type="button" variant="secondary" loading={testSource.isPending && testSource.variables === s.id} onClick={() => testSource.mutate(s.id)}>
                  {t('link.testSource')}
                </Button>
              )}
              {testResult[s.id] && <span className="integrations__hint">{testResult[s.id]}</span>}
              {s.urlWarning && <span className="integrations__hint">{s.urlWarning}</span>}
            </li>
          ))}
        </ul>
      )}
      {integration.mine && (
        <form className="integrations__grid" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
          <Input label={t('link.sourceName')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={120} required />
          <Input label={t('link.serviceUrl')} hint={t('link.serviceUrlHint')} value={form.serviceUrl} onChange={(e) => setForm({ ...form, serviceUrl: e.target.value })} dir="ltr" placeholder="http://nav:7048/DynamicsNAV/OData" required />
          <Input label={t('link.entitySet')} value={form.entitySet} onChange={(e) => setForm({ ...form, entitySet: e.target.value })} dir="ltr" placeholder="Company('CRONUS')/Purchase_Invoice" required />
          <Input label={t('link.keyField')} hint={t('link.keyFieldHint')} value={form.keyField} onChange={(e) => setForm({ ...form, keyField: e.target.value })} dir="ltr" maxLength={60} />
          <Input label={t('link.filter')} hint={t('link.filterHint')} value={form.filter} onChange={(e) => setForm({ ...form, filter: e.target.value })} dir="ltr" maxLength={2000} />
          <Input label={t('link.top')} value={form.top} onChange={(e) => setForm({ ...form, top: e.target.value })} dir="ltr" />
          <Select label={t('link.authMode')} hint={t('link.authModeHint')} value={form.authMode} onChange={(e) => setForm({ ...form, authMode: e.target.value as typeof form.authMode })}>
            <option value="basic">{t('link.authBasic')}</option>
            <option value="ntlm">{t('link.authNtlm')}</option>
            <option value="bearer">{t('link.authBearer')}</option>
            <option value="none">{t('link.authNone')}</option>
          </Select>
          {(form.authMode === 'basic' || form.authMode === 'ntlm') && (
            <Input label={t('link.authUsername')} value={form.authUsername} onChange={(e) => setForm({ ...form, authUsername: e.target.value })} dir="ltr" maxLength={200} required />
          )}
          {form.authMode === 'ntlm' && (
            <Input label={t('link.authDomain')} hint={t('link.authDomainHint')} value={form.authDomain} onChange={(e) => setForm({ ...form, authDomain: e.target.value })} dir="ltr" maxLength={200} />
          )}
          {form.authMode !== 'none' && (
            <Input
              label={t(form.authMode === 'basic' ? 'link.authSecretBasic' : form.authMode === 'ntlm' ? 'link.authSecretNtlm' : 'link.authSecretBearer')}
              hint={t('integrations.secretHint')}
              type="password"
              value={form.secret}
              onChange={(e) => setForm({ ...form, secret: e.target.value })}
              dir="ltr"
              required
            />
          )}
          <Input label={t('link.archiveTitleField')} hint={t('link.archiveFieldsHint')} value={form.archiveTitleField} onChange={(e) => setForm({ ...form, archiveTitleField: e.target.value })} dir="ltr" maxLength={80} placeholder="Description" />
          <Input label={t('link.archiveDateField')} value={form.archiveDateField} onChange={(e) => setForm({ ...form, archiveDateField: e.target.value })} dir="ltr" maxLength={80} placeholder="Posting_Date" />
          <Input label={t('link.archiveTypeField')} value={form.archiveTypeField} onChange={(e) => setForm({ ...form, archiveTypeField: e.target.value })} dir="ltr" maxLength={80} placeholder="Document_Type" />
          <Button type="submit" loading={add.isPending}>{t('common.add')}</Button>
        </form>
      )}
    </Card>
  );
}
