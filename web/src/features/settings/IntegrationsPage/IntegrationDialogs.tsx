import type { PayloadDto } from '../../../shared/payload';
import { useTranslation } from 'react-i18next';
import { Button, Dialog } from '../../../design-system/components';
import { DateText } from '../../../shared/DateText';

export function IntegrationDialogs({ openCall, setOpenCall, confirmRevoke, setConfirmRevoke, revoke }: PayloadDto) {
  const { t } = useTranslation();
  return (
    <>
      {openCall && (
        <Dialog title={t(`integrations.eventKind.${openCall.event ?? ''}`, { defaultValue: t('integrations.callFallback') })} onClose={() => setOpenCall(null)}
          actions={<Button variant="ghost" onClick={() => setOpenCall(null)}>{t('common.cancel')}</Button>}>
          <p className="integrations__code">{t('integrations.eventCode', { code: openCall.event ?? '—' })}</p>
          <dl className="integrations__call">
            <dt>{t('integrations.when')}</dt><dd><DateText value={openCall.createdAt} withTime /></dd>
            <dt>{t('integrations.direction')}</dt><dd>{t(`integrations.directionKind.${openCall.direction}`)}</dd>
            <dt>{t('integrations.connection')}</dt><dd><bdi>{openCall.connectionCode ?? '—'}</bdi></dd>
            <dt>{t('integrations.usedBy')}</dt><dd>{openCall.actor.name ?? '—'}</dd>
            <dt>{t('integrations.owner')}</dt><dd>{openCall.mine ? t('integrations.mineShort') : openCall.owner.name ?? '—'}</dd>
            <dt>{t('common.status')}</dt><dd>{t(`integrations.stateKind.${openCall.state}`)} · {t('integrations.attempt')} {openCall.attempt}{openCall.latencyMs === null ? '' : ` · ${openCall.latencyMs} ms`}</dd>
            {openCall.error && <><dt>{t('integrations.error')}</dt><dd>{t(`integrations.reasonKind.${openCall.error}`, { defaultValue: openCall.error })}</dd></>}
          </dl>
          <p className="integrations__hint">{openCall.direction === 'inbound' ? t('integrations.whatCameIn') : t('integrations.whatWentOut')}</p>
          <pre className="integrations__raw" dir="ltr">{openCall.request ? JSON.stringify(openCall.request, null, 2) : t('integrations.noPayload')}</pre>
          <p className="integrations__hint">{t('integrations.whatCameBack')}</p>
          <pre className="integrations__raw" dir="ltr">{openCall.responseBody || (openCall.responseStatus === null ? t('integrations.noAnswer') : `${openCall.responseStatus}`)}</pre>
          <p className="integrations__hint">{t('integrations.rawNote')}</p>
        </Dialog>
      )}
      {confirmRevoke && (
        <Dialog title={t('integrations.stopTitle')} onClose={() => setConfirmRevoke(false)}
          actions={<><Button variant="ghost" onClick={() => setConfirmRevoke(false)}>{t('common.cancel')}</Button>
            <Button variant="danger" loading={revoke.isPending} onClick={() => revoke.mutate()}>{t('integrations.stop')}</Button></>}>
          <p>{t('integrations.stopBody')}</p>
        </Dialog>
      )}
    </>
  );
}
