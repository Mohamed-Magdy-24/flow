import { Button, Card } from '../../design-system/components';
import { WhatsAppReadiness } from './productivityDto';
import { WhatsAppDeliveries } from './WhatsAppDeliveries';
import type { useProductivityPage } from './useProductivityPage';

type WhatsAppCardModel = Pick<
  ReturnType<typeof useProductivityPage>,
  | 't' | 'phone' | 'setPhone' | 'message' | 'setMessage'
  | 'templateParameters' | 'setTemplateParameters' | 'templateParameterList'
  | 'templateParametersOk' | 'manualLink' | 'whatsapp' | 'whatsAppDeliveries'
  | 'sendWhatsApp' | 'status'
>;

/** WhatsApp send card (#63): manual link always, automatic template send
 *  with its body values when the operator configured it, recent receipts. */
export function WhatsAppCard({
  t, phone, setPhone, message, setMessage, templateParameters, setTemplateParameters,
  templateParameterList, templateParametersOk, manualLink, whatsapp, whatsAppDeliveries,
  sendWhatsApp, status,
}: WhatsAppCardModel) {
  return (
    <Card>
      <h2>{t('productivity.whatsapp')}</h2>
      {status === WhatsAppReadiness.Ready && (
        <p>{t('productivity.whatsappReady', {
          template: whatsapp.data?.templateName ?? '', language: whatsapp.data?.templateLanguage ?? '',
        })}</p>
      )}
      {status === WhatsAppReadiness.Missing && <p>{t('productivity.whatsappMissing', { missing: (whatsapp.data?.missing ?? []).join(', ') })}</p>}
      <label>{t('productivity.whatsappPhone')}<input value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" /></label>
      <label>{t('productivity.whatsappMessage')}<input value={message} onChange={(e) => setMessage(e.target.value)} /></label>
      <label>
        {t('productivity.whatsappTemplateParameters')}
        <textarea
          value={templateParameters} rows={3} style={{ width: '100%' }}
          onChange={(e) => setTemplateParameters(e.target.value)}
        />
      </label>
      <p>{templateParametersOk
        ? t('productivity.whatsappTemplateParametersHint', { count: templateParameterList.length })
        : t('productivity.whatsappTemplateParametersTooMany')}</p>
      <Button
        loading={sendWhatsApp.isPending}
        disabled={!phone.trim() || !message.trim() || !templateParametersOk}
        onClick={() => sendWhatsApp.mutate()}
      >
        {t('productivity.whatsappSend')}
      </Button>
      {manualLink && <p><a href={manualLink} target="_blank" rel="noreferrer">{t('productivity.whatsappLink')}</a></p>}
      {whatsapp.data && <p>{whatsapp.data.webhookConfigured
        ? t('productivity.whatsappWebhookOn')
        : t('productivity.whatsappWebhookOff')}</p>}
      {whatsAppDeliveries.data && <WhatsAppDeliveries items={whatsAppDeliveries.data.items} />}
    </Card>
  );
}
