import type { PayloadDto } from '../../../shared/payload';
import { QueryError, SkeletonRows } from '../../../design-system/components';
import '.././IntegrationsPage.css';
import { IntegrationDetailCards, IntegrationOverview } from './IntegrationOverview';
import { IntegrationCallLog } from './IntegrationCallLog';
import { IntegrationDialogs } from './IntegrationDialogs';
import { OutboundDestinationsCard } from '../destinations/OutboundDestinationsCard';
import { useIntegrationsPageController } from './useIntegrationsPageController';

export function IntegrationsPage() {
  const c = useIntegrationsPageController();
  const { t, ar, isAdmin, canConnect, name, connections, users, sites, cycles, mappingTypes, selectedId, setSelectedId, filter, setFilter, log, form, setForm, endpoint, setEndpoint, issuedToken, setIssuedToken, testResult, setTestResult, shareForm, setShareForm, mapping, setMapping, openCall, setOpenCall, confirmRevoke, setConfirmRevoke, create, createFields, connectionActions, detailData, mappingActions, shareActions, profile } = c;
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
        profile={profile} form={form} setForm={setForm} create={create} createFields={createFields} sites={sites.data?.items ?? []}
        selectedId={selectedId} setSelectedId={(id) => { setSelectedId(id); setIssuedToken(null); setTestResult(null); }} />
      {canConnect && <OutboundDestinationsCard isAdmin={isAdmin} />}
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
