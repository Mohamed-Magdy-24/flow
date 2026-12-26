import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState, Input, Select, Table, Textarea, useToast, type Column } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import type { AdminDocType, IntegrationDetail, IntegrationSource } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';
import { PushRule } from './part_0';
import { parseFieldMap } from './part_1';
import { fieldMapText } from './part_2';
import { statusOptions } from './part_4';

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
