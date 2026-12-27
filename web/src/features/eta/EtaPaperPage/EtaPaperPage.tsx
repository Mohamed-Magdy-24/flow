import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Card, EmptyState, SkeletonRows } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { useApiError } from '../../../shared/hooks/useApiError';
import { useEtaPaperData } from '../useEtaPaper';
import { DocumentStatus } from '../../../shared/api/types';
import { useEtaActions } from '../useEtaActions';
import { EtaReceiverCard, EtaLinesCard } from '../EtaReceiverLines';
import { EtaPreviewCard } from '../EtaPreviewCard';
import '../EtaPages.css';

export function EtaPaperPage() {
  const { t } = useTranslation();
  const apiError = useApiError();
  const state = useEtaPaperData();
  const actions = useEtaActions(state.id, state.receiver, state.lines, state.setErrors);
  if (state.state.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (state.state.isError || !state.state.data) {
    return <EmptyState tone="error" title={apiError(state.state.error)} />;
  }
  const data = state.state.data;
  const editable = data.paper.status === DocumentStatus.Draft || data.paper.status === DocumentStatus.Returned;
  const canEdit = editable && (state.can('etaInvoice') || state.can('etaSubmit'));
  const noCredentials = state.profile.data
    ? !state.profile.data.clientId || !state.profile.data.hasClientSecret : false;
  const noBridge = state.bridge.data ? !state.bridge.data.configured : false;
  const sendBlocked = noCredentials || noBridge;
  return (
    <>
      <PageHeader title={t('eta.paperTitle')}
        subtitle={`${data.paper.number ?? t('common.draftNumber')} · ${data.paper.summary}`}
        actions={<Link className="btn btn--secondary" to={`/documents/${state.id}`}>{t('eta.backToPaper')}</Link>} />
      {!data.profileConfigured && (
        <EmptyState title={t('eta.notConfigured')} body={t('eta.notConfiguredBody')}
          action={state.can('etaSettings')
            ? <Link className="btn" to="/settings/e-invoicing">{t('eta.openSettings')}</Link> : undefined} />
      )}
      <EtaReceiverCard receiver={state.receiver} setReceiver={state.setReceiver}
        errors={state.errors} canEdit={canEdit} />
      <EtaLinesCard lines={state.lines} setLines={state.setLines}
        codes={state.codes.data ?? []} canEdit={canEdit} amount={data.paper.amount} />
      {canEdit && (
        <Card>
          <div className="eta__actions">
            <Button variant="secondary" loading={actions.save.isPending}
              onClick={() => actions.save.mutate()}>{t('eta.saveData')}</Button>
            <Button loading={actions.generate.isPending}
              onClick={() => actions.generate.mutate()}>{t('eta.generate')}</Button>
            <span className="eta__hint">{t('eta.generateHint')}</span>
          </div>
        </Card>
      )}
      <EtaPreviewCard
        document={data.document}
        payloadText={data.document ? JSON.stringify(data.document.payload, null, 2) : ''}
        can={state.can} sendBlocked={sendBlocked} noCredentials={noCredentials} noBridge={noBridge}
        bridgeConfigured={state.bridge.data?.configured}
        actions={actions} attempts={state.attempts.data ?? []}
        attemptsAllowed={state.can('etaInvoice')} id={state.id} />
    </>
  );
}
