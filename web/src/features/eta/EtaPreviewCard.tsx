import type { PayloadDto } from '../../shared/payload';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState } from '../../design-system/components';
import { EtaAttemptsTable } from './EtaAttemptsTable';
import { EtaDocumentStatus, EtaQrStatus } from '../../shared/api/types';

export function EtaPreviewCard({ document, payloadText, can, sendBlocked, noCredentials, noBridge, bridgeConfigured, actions, attempts, attemptsAllowed }: PayloadDto) {
  const { t } = useTranslation();
  return (
    <>
      {sendBlocked !== undefined && (
        <Card title={t('eta.previewTitle')}>
          {!document ? <EmptyState title={t('eta.noDocument')} body={t('eta.noDocumentBody')} /> : (
            <>
              <EtaDocumentFacts document={document} />
              <pre className="eta__json" dir="ltr">{payloadText}</pre>
              <div className="eta__actions">
                <Button variant="secondary" loading={actions.sign.isPending}
                  disabled={!can('etaSubmit') || document.status !== EtaDocumentStatus.Generated || sendBlocked}
                  onClick={() => actions.sign.mutate()}>{t('eta.sign')}</Button>
                <Button loading={actions.submit.isPending}
                  disabled={!can('etaSubmit') || !document.signed || document.status === EtaDocumentStatus.Accepted || sendBlocked}
                  onClick={() => actions.submit.mutate()}>{t('eta.submit')}</Button>
                {can('etaSubmit') && noCredentials && <span className="eta__pending">{t('eta.noCredentials')}</span>}
                {can('etaSubmit') && !noCredentials && noBridge && <span className="eta__pending">{t('eta.noBridge')}</span>}
                {can('etaSubmit') && !sendBlocked && document.status === EtaDocumentStatus.Generated && !document.signed &&
                  <span className="eta__hint">{t('eta.notSignedYet')}</span>}
                {can('etaSubmit') && !sendBlocked && bridgeConfigured &&
                  <span className="eta__hint">{t('eta.bridgeReady')}</span>}
              </div>
            </>
          )}
        </Card>
      )}
      {attemptsAllowed && (
        <Card title={t('eta.attemptsTitle')}>
          <p className="eta__hint">{t('eta.attemptsHint')}</p>
          {attempts.length > 0
            ? <EtaAttemptsTable rows={attempts} />
            : <EmptyState title={t('eta.noAttempts')} body={t('eta.noAttemptsBody')} />}
        </Card>
      )}
      <p className="eta__hint">{t('eta.legal')}</p>
    </>
  );
}

function EtaDocumentFacts({ document }: { document: PayloadDto }) {
  const { t } = useTranslation();
  return (
    <div className="eta__facts">
      <span><em>{t('eta.status')}</em>
        <Badge tone={document.status === EtaDocumentStatus.Accepted ? 'success' : document.status === EtaDocumentStatus.Rejected || document.status === EtaDocumentStatus.Failed ? 'danger' : 'neutral'}>
          {t(`eta.documentStatus.${document.status}`, { defaultValue: document.status })}
        </Badge>
      </span>
      <span><em>{t('eta.environment')}</em>{document.environment === 'production' ? t('eta.production') : t('eta.preproduction')}</span>
      <span><em>{t('eta.hash')}</em><code dir="ltr">{document.canonicalHash?.slice(0, 16) ?? '—'}…</code></span>
      <span><em>{t('eta.etaUuid')}</em><code dir="ltr">{document.etaUuid ?? '—'}</code></span>
      <span><em>{t('eta.qr')}</em>{document.qr.status === EtaQrStatus.Ready
        ? <code dir="ltr">{document.qr.value}</code>
        : <span className="eta__pending">{t(`eta.qrReason.${document.qr.code}`, { defaultValue: document.qr.reason })}</span>}</span>
    </div>
  );
}
