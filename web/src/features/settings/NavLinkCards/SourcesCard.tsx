import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { Card, useToast } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import { type IntegrationDetail, type IntegrationSource } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';
import { SourceForm, SourceList } from './SourceList';
import { useAuth } from '../../../shared/auth/AuthContext';
import { OUTBOUND_DESTINATIONS_KEY } from '../destinations/destinationApi';
import { DestinationStatus, destinationRefFromPayload, type DestinationRefDto } from '../destinations/destinationDto';

export function SourcesCard({ integration }: { integration: IntegrationDetail }) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const isAdmin = can('admin.integrations');
  const sources = useQuery({ queryKey: ['integration-sources', integration.id], queryFn: () => queries.integrationSources(integration.id) });
  // One card DTO: the new-source form, each source's last test answer, and
  // the destination each saved source landed on.
  const { state: card, setter } = useViewModelState({
    form: {
      name: '', serviceUrl: '', entitySet: '', filter: '', keyField: 'No', top: '100', secret: '',
      authMode: 'basic' as 'none' | 'bearer' | 'basic' | 'ntlm', authUsername: '', authDomain: '',
      archiveTitleField: '', archiveDateField: '', archiveTypeField: '',
    },
    testResult: {} as {[key: string]: string},
    destinationRefs: {} as { [sourceId: string]: DestinationRefDto },
  });
  const { form, testResult, destinationRefs } = card;
  const setForm = setter('form'); const setTestResult = setter('testResult');
  const setDestinationRefs = setter('destinationRefs');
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
      const destination = destinationRefFromPayload(saved.destination);
      if (destination) {
        setDestinationRefs((prev) => ({ ...prev, [saved.id]: destination }));
      }
      const waiting = destination && destination.status !== DestinationStatus.Approved;
      toast('success', waiting ? t('destinations.sourceWaiting') : saved.warning ?? t('settings.saved'));
      await queryClient.invalidateQueries({ queryKey: ['integration-sources', integration.id] });
      await queryClient.invalidateQueries({ queryKey: ['integration', integration.id] });
      await queryClient.invalidateQueries({ queryKey: OUTBOUND_DESTINATIONS_KEY });
    },
    onError: (e) => toast('error', apiError(e)),
  });
  const items: IntegrationSource[] = sources.data?.items ?? [];
  return (
    <Card title={t('link.sources')}>
      <SourceList integration={integration} items={items} testResult={testResult}
        testPending={testSource.isPending} testingId={testSource.variables}
        isAdmin={isAdmin} destinationRefs={destinationRefs}
        onTest={(id) => testSource.mutate(id)} />
      <SourceForm integration={integration} isAdmin={isAdmin} form={{ ...form }}
        setForm={(next) => setForm(next as typeof form)} pending={add.isPending}
        onAdd={() => add.mutate()} />
    </Card>
  );
}
