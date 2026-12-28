import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { Card, useToast } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import type { IntegrationDetail } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';
import { PushRule } from './PushRule';
import { parseFieldMap } from './ParseFieldMap';
import { statusOptions } from './StatusOptions';
import { PushRuleForm, PushRulesList } from './PushRulesList';

export function PushRuleCard({ integration, lang }: { integration: IntegrationDetail; lang: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const sources = useQuery({ queryKey: ['integration-sources', integration.id], queryFn: () => queries.integrationSources(integration.id) });
  const types = useQuery({ queryKey: ['admin-doc-types'], queryFn: queries.adminDocTypes, enabled: integration.mine });
  const rules = integration.mappings.filter((m) => m.targetKind === 'push_document');
  const { state: form, patch: patchForm } = useViewModelState({ typeCode: '', statusCode: '', referenceField: '', sourceId: '', targetEntitySet: '', codeResponseField: '', updateMethod: 'MERGE', fieldMap: 'document.number=Document_No\ndocument.summary=Description' });
  const type = (types.data?.items ?? []).find((x) => x.code === form.typeCode);
  const referenceFields = (type?.formSchema.fields ?? []).filter((f) => f.reference === true);
  const statuses = statusOptions(type, lang);
  const add = useMutation({
    mutationFn: () => queries.addIntegrationMapping(integration.id, {
      targetKind: 'push_document', typeCode: form.typeCode, triggerStatusCode: form.statusCode,
      referenceField: form.referenceField, sourceId: form.sourceId, targetEntitySet: form.targetEntitySet.trim(),
      codeResponseField: form.codeResponseField.trim() || null, updateMethod: form.updateMethod as PushRule['updateMethod'],
      fieldMap: parseFieldMap(form.fieldMap),
    }),
    onSuccess: async () => { toast('success', t('link.ruleSaved')); await queryClient.invalidateQueries({ queryKey: ['integration', integration.id] }); },
    onError: (e) => toast('error', apiError(e)),
  });
  const run = useMutation({
    mutationFn: () => queries.runPush(),
    onSuccess: async (r) => { toast('success', t('link.pushRan', { sent: r.sent, codes: r.codes })); await queryClient.invalidateQueries({ queryKey: ['integration-calls'] }); },
    onError: (e) => toast('error', apiError(e)),
  });
  const map = parseFieldMap(form.fieldMap);
  const ready = Boolean(form.typeCode && form.statusCode && form.referenceField && form.sourceId && form.targetEntitySet.trim() && Object.keys(map).length > 0);
  return (
    <Card title={t('link.pushRules')}>
      <p className="integrations__hint">{t('link.pushHint')}</p>
      <PushRulesList rules={rules} />
      <PushRuleForm integration={integration} lang={lang} types={types.data?.items ?? []}
        sources={(sources.data?.items ?? []).map((s) => ({ id: s.id, name: s.name }))}
        form={form} setForm={(next) => patchForm(next as typeof form)} statuses={statuses}
        referenceFields={referenceFields} ready={ready} addPending={add.isPending} runPending={run.isPending}
        onAdd={() => add.mutate()} onRun={() => run.mutate()} />
    </Card>
  );
}
