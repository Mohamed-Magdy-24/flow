import type { PayloadDto } from '../../../shared/payload';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { QueryError, SkeletonRows, useToast } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import type { IntegrationDetail } from '../../../shared/api/types';
import { useAuth } from '../../../shared/auth/AuthContext';
import { useApiError } from '../../../shared/hooks/useApiError';
import '.././IntegrationsPage.css';
import { useIntegrationConnectionActions, useIntegrationMappingActions, useIntegrationShareActions } from './part_1';
import { IntegrationDetailCards, IntegrationOverview } from './part_2';
import { IntegrationCallLog } from './part_5';
import { IntegrationDialogs } from './part_6';

export function IntegrationsPage() {
  const { t, i18n } = useTranslation();
  const { can, profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const ar = i18n.language === 'ar';
  const isAdmin = can('admin.integrations');
  const canConnect = isAdmin || can('integrations.ownAccount');
  const name = (c: { nameEn: string; nameAr: string }) => (ar ? c.nameAr : c.nameEn);
  const connections = useQuery({ queryKey: ['integrations'], queryFn: queries.integrations });
  const users = useQuery({ queryKey: ['users'], queryFn: queries.users, enabled: isAdmin });
  const sites = useQuery({ queryKey: ['sites'], queryFn: queries.sites, enabled: canConnect });
  const cycles = useQuery({ queryKey: ['cycles'], queryFn: queries.adminCycles, enabled: isAdmin });
  const adminTypes = useQuery({ queryKey: ['admin-doc-types'], queryFn: queries.adminDocTypes, enabled: canConnect && can('manageDocuments') });
  const myTypes = useQuery({ queryKey: ['types'], queryFn: queries.types, enabled: canConnect && !can('manageDocuments') });
  const mappingTypes = adminTypes.data?.items ?? myTypes.data?.items ?? [];
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detail = useQuery({ queryKey: ['integration', selectedId], queryFn: () => queries.integration(selectedId!), enabled: Boolean(selectedId) });
  const [filter, setFilter] = useState({ direction: '', state: '' });
  const log = useQuery({ queryKey: ['integration-calls', filter.direction, filter.state], queryFn: () => queries.integrationCalls({ direction: filter.direction || undefined, state: filter.state || undefined }) });
  const [form, setForm] = useState({ code: '', nameEn: '', nameAr: '', siteId: '' });
  const [endpoint, setEndpoint] = useState({ url: '', method: 'POST', bodyTemplate: '', timeoutMs: '10000', secret: '', cycleNodeId: '' });
  const [issuedToken, setIssuedToken] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [shareForm, setShareForm] = useState({ subjectKind: 'user' as 'user' | 'role' | 'site', userId: '', role: '', siteId: '' });
  const [mapping, setMapping] = useState({ targetKind: 'create_document' as 'create_document' | 'change_status', typeCode: '', siteId: '', userId: '', statusCode: '', idempotencyField: 'id', required: '', fieldMap: '' });
  const [openCall, setOpenCall] = useState<PayloadDto | null>(null);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['integrations'] });
    await queryClient.invalidateQueries({ queryKey: ['integration'] });
    await queryClient.invalidateQueries({ queryKey: ['integration-calls'] });
    await queryClient.invalidateQueries({ queryKey: ['me'] });
  };
  const create = useMutation({
    mutationFn: () => queries.createIntegration({ code: form.code.trim().toUpperCase(), nameEn: form.nameEn, nameAr: form.nameAr, siteId: form.siteId || null, enabled: true }),
    onSuccess: async (r) => { setForm({ code: '', nameEn: '', nameAr: '', siteId: '' }); setSelectedId(r.id); toast('success', t('settings.saved')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const connectionActions = useIntegrationConnectionActions(selectedId, endpoint, setEndpoint, setIssuedToken, setTestResult, setConfirmRevoke, setSelectedId, refresh);
  const detailData = detail.data as IntegrationDetail | undefined;
  const mappingActions = useIntegrationMappingActions(selectedId, detailData, isAdmin, profile?.id, mapping, setMapping, refresh);
  const shareActions = useIntegrationShareActions(selectedId, shareForm, setShareForm, refresh);
  if (connections.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (connections.isError) return <QueryError onRetry={() => { void connections.refetch(); }} />;
  const rows = connections.data!.items;
  const mine = rows.filter((c) => c.mine);
  const shared = rows.filter((c) => !c.mine && c.sharedWithMe !== null);
  const others = rows.filter((c) => !c.mine && c.sharedWithMe === null);
  const boundLink = Boolean(detailData?.siteId);
  const personalLink = boundLink && !isAdmin;
  return (
    <>
      <IntegrationOverview mine={mine} shared={shared} others={others} name={name} ar={ar} canConnect={canConnect} isAdmin={isAdmin}
        profile={profile} form={form} setForm={setForm} create={create} sites={sites.data?.items ?? []}
        selectedId={selectedId} setSelectedId={(id) => { setSelectedId(id); setIssuedToken(null); setTestResult(null); }} />
      {selectedId && detailData && detailData.full && (
        <IntegrationDetailCards detailData={detailData} personalLink={personalLink} boundLink={boundLink} isAdmin={isAdmin} ar={ar}
          endpoint={endpoint} setEndpoint={setEndpoint} issuedToken={issuedToken} testResult={testResult}
          mapping={mapping} setMapping={setMapping} mappingTypes={mappingTypes} users={users.data?.items ?? []}
          sites={sites.data?.items ?? []} cycles={cycles.data?.items ?? []} profile={profile}
          shareForm={shareForm} setShareForm={setShareForm} connectionActions={connectionActions}
          mappingActions={mappingActions} shareActions={shareActions} confirmRevoke={confirmRevoke}
          setConfirmRevoke={setConfirmRevoke} />
      )}
      <IntegrationCallLog data={log.data} loading={log.isLoading} filter={filter} setFilter={setFilter} replay={mappingActions.replay}
        onRowClick={(call: PayloadDto) => setOpenCall(call)} />
      <IntegrationDialogs openCall={openCall} setOpenCall={setOpenCall} confirmRevoke={confirmRevoke}
        setConfirmRevoke={setConfirmRevoke} revoke={connectionActions.revoke} />
    </>
  );
}
