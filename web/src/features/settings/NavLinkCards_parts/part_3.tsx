import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import type { IntegrationDetail, IntegrationSource } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';
import { useToast } from '../../../design-system/components';
import { SourceForm, SourceList } from './part_6';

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
  const [testResult, setTestResult] = useState<{[key: string]: string}>({});
  const testSource = useMutation({
    mutationFn: (sourceId: string) => queries.testIntegrationSource(integration.id, sourceId),
    onSuccess: (r, sourceId) => setTestResult((prev) => ({ ...prev, [sourceId]: r.message })),
    onError: (e, sourceId) => setTestResult((prev) => ({ ...prev, [sourceId]: apiError(e) })),
  });
  const add = useMutation({
    mutationFn: () => queries.addIntegrationSource(integration.id, {
      kind: 'odata', name: form.name.trim(), serviceUrl: form.serviceUrl.trim(), entitySet: form.entitySet.trim(),
      filter: form.filter.trim() || null, keyField: form.keyField.trim() || 'id', top: Number(form.top) || 100,
      headers: {}, secret: form.authMode === 'none' ? null : form.secret || null, authMode: form.authMode,
      authUsername: form.authUsername.trim() || null, authDomain: form.authDomain.trim() || null,
      archiveTitleField: form.archiveTitleField.trim() || null, archiveDateField: form.archiveDateField.trim() || null,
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
      <SourceList integration={integration} items={items} testResult={testResult}
        testPending={testSource.isPending} testingId={testSource.variables}
        onTest={(id) => testSource.mutate(id)} />
      <SourceForm integration={integration} form={{ ...form }}
        setForm={(next) => setForm(next as typeof form)} pending={add.isPending}
        onAdd={() => add.mutate()} />
    </Card>
  );
}
