import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState, Input, Select, Table, Textarea, useToast, type Column } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import type { AdminDocType, IntegrationDetail, IntegrationSource } from '../../shared/api/types';

/** One push rule as the connection carries it. */
type PushRule = IntegrationDetail['mappings'][number];
import { useApiError } from '../../shared/hooks/useApiError';

/**
 * The link to a system of record, on the connection's own screen: where the system lives (a source), and
 * when a paper goes there (a push rule, with the status the person chooses).
 *
 * A field map is typed as one line per field, `what the paper has=what the other system calls it`,
 * because the other system's field names are its own and nothing here may guess them.
 */
function parseFieldMap(text: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const line of text.split('\n')) {
    const at = line.indexOf('=');
    if (at <= 0) continue;
    const from = line.slice(0, at).trim();
    const to = line.slice(at + 1).trim();
    if (from && to) map[from] = to;
  }
  return map;
}

const fieldMapText = (map: Record<string, string>): string => Object.entries(map).map(([from, to]) => `${from}=${to}`).join('\n');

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

/** The statuses a type shows, in the order it shows them, with the name the person gave each one. */
function statusOptions(type: AdminDocType | undefined, lang: string): { code: string; label: string }[] {
  if (!type) return [];
  return type.statuses.map((s) => ({
    code: s.code,
    label: (lang === 'ar' ? s.nameAr ?? s.nameEn : s.nameEn ?? s.nameAr) ?? s.code,
  }));
}

export function PushRuleCard({ integration, lang }: { integration: IntegrationDetail; lang: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const sources = useQuery({ queryKey: ['integration-sources', integration.id], queryFn: () => queries.integrationSources(integration.id) });
  const types = useQuery({ queryKey: ['admin-doc-types'], queryFn: queries.adminDocTypes, enabled: integration.mine });
  const rules = integration.mappings.filter((m) => m.targetKind === 'push_document');
  const [form, setForm] = useState({ typeCode: '', status: '', referenceField: '', sourceId: '', targetEntitySet: '', codeResponseField: '', updateMethod: 'MERGE', fieldMap: 'document.number=Document_No\ndocument.summary=Description' });

  const type = (types.data?.items ?? []).find((x) => x.code === form.typeCode);
  const referenceFields = (type?.formSchema.fields ?? []).filter((f) => f.reference === true);
  const statuses = statusOptions(type, lang);

  const add = useMutation({
    mutationFn: () =>
      queries.addIntegrationMapping(integration.id, {
        targetKind: 'push_document',
        typeCode: form.typeCode,
        triggerStatusCode: form.status,
        referenceField: form.referenceField,
        sourceId: form.sourceId,
        targetEntitySet: form.targetEntitySet.trim(),
        codeResponseField: form.codeResponseField.trim() || null,
        updateMethod: form.updateMethod as PushRule['updateMethod'],
        fieldMap: parseFieldMap(form.fieldMap),
      }),
    onSuccess: async () => {
      toast('success', t('link.ruleSaved'));
      await queryClient.invalidateQueries({ queryKey: ['integration', integration.id] });
    },
    onError: (e) => toast('error', apiError(e)),
  });
  const run = useMutation({
    mutationFn: () => queries.runPush(),
    onSuccess: async (r) => {
      toast('success', t('link.pushRan', { sent: r.sent, codes: r.codes }));
      await queryClient.invalidateQueries({ queryKey: ['integration-calls'] });
    },
    onError: (e) => toast('error', apiError(e)),
  });

  const map = parseFieldMap(form.fieldMap);
  const ready = Boolean(form.typeCode && form.status && form.referenceField && form.sourceId && form.targetEntitySet.trim() && Object.keys(map).length > 0);

  const columns: Column<PushRule>[] = [
    { key: 'type', header: t('common.type'), render: (r) => r.typeCode ?? '' },
    { key: 'status', header: t('link.status'), render: (r) => r.triggerStatusCode ?? '' },
    { key: 'field', header: t('link.referenceField'), render: (r) => r.referenceField ?? '' },
    { key: 'set', header: t('link.recordSet'), render: (r) => <span dir="ltr">{r.targetEntitySet ?? ''}</span> },
    { key: 'code', header: t('link.codeField'), render: (r) => <span dir="ltr">{r.codeResponseField ?? '—'}</span> },
    { key: 'map', header: t('link.fieldMap'), render: (r) => <span dir="ltr">{fieldMapText(r.fieldMap)}</span> },
  ];

  return (
    <Card title={t('link.pushRules')}>
      <p className="integrations__hint">{t('link.pushHint')}</p>
      {rules.length === 0 ? (
        <EmptyState title={t('link.noRules')} />
      ) : (
        <Table columns={columns} rows={rules} rowKey={(r) => r.id} />
      )}
      {integration.mine && (
        <>
          <form className="integrations__grid" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
            <Select label={t('common.type')} value={form.typeCode} onChange={(e) => setForm({ ...form, typeCode: e.target.value, status: '', referenceField: '' })} required>
              <option value="">—</option>
              {(types.data?.items ?? []).map((x) => <option key={x.code} value={x.code}>{`${x.code} · ${lang === 'ar' ? x.nameAr : x.nameEn}`}</option>)}
            </Select>
            <Select label={t('link.status')} hint={t('link.statusHint')} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} required>
              <option value="">—</option>
              {statuses.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}
            </Select>
            <Select label={t('link.referenceField')} hint={t('link.referenceFieldHint')} value={form.referenceField} onChange={(e) => setForm({ ...form, referenceField: e.target.value })} required>
              <option value="">—</option>
              {referenceFields.map((f) => <option key={f.key} value={f.key}>{f.labelEn ?? f.key}</option>)}
            </Select>
            {referenceFields.length === 0 && form.typeCode !== '' && <p className="integrations__hint">{t('link.noReferenceField')}</p>}
            <Select label={t('link.source')} value={form.sourceId} onChange={(e) => setForm({ ...form, sourceId: e.target.value })} required>
              <option value="">—</option>
              {(sources.data?.items ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
            <Input label={t('link.recordSet')} hint={t('link.recordSetHint')} value={form.targetEntitySet} onChange={(e) => setForm({ ...form, targetEntitySet: e.target.value })} dir="ltr" maxLength={120} required />
            <Input label={t('link.codeField')} hint={t('link.codeFieldHint')} value={form.codeResponseField} onChange={(e) => setForm({ ...form, codeResponseField: e.target.value })} dir="ltr" maxLength={200} />
            <Select label={t('link.updateMethod')} hint={t('link.updateMethodHint')} value={form.updateMethod} onChange={(e) => setForm({ ...form, updateMethod: e.target.value })}>
              {['MERGE', 'PATCH', 'PUT'].map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
            <Textarea label={t('link.fieldMap')} hint={t('link.fieldMapHint')} value={form.fieldMap} onChange={(e) => setForm({ ...form, fieldMap: e.target.value })} dir="ltr" rows={4} />
            <Button type="submit" loading={add.isPending} disabled={!ready}>{t('link.addRule')}</Button>
          </form>
          <div className="integrations__row">
            <Button variant="secondary" loading={run.isPending} onClick={() => run.mutate()}>{t('link.pushNow')}</Button>
            <span className="integrations__hint">{t('link.pushNowHint')}</span>
          </div>
        </>
      )}
    </Card>
  );
}
