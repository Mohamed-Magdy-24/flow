import { useTranslation } from 'react-i18next';
import { Badge } from '../../design-system/components';
import { WhatsAppDeliveryState, type WhatsAppDeliveryDto } from './productivityDto';

/**
 * Recent WhatsApp deliveries (#63): what Meta last reported for each
 * message sent as the company number. Recipients arrive masked from the
 * server; the badge tone follows the receipt, nothing is recoloured here.
 */
export function WhatsAppDeliveries({ items }: { items: WhatsAppDeliveryDto[] }) {
  const { t, i18n } = useTranslation();
  if (items.length === 0) return <p>{t('productivity.whatsappNoDeliveries')}</p>;
  return (
    <>
      <h3>{t('productivity.whatsappDeliveries')}</h3>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <Badge tone={item.status === WhatsAppDeliveryState.Failed ? 'danger' : item.status === WhatsAppDeliveryState.Sent ? 'warning' : 'success'}>
              {t(`productivity.whatsappDelivery.${item.status}`)}
            </Badge>{' '}
            <span dir="ltr">{item.recipientMasked}</span>
            {' — '}{new Date(item.updatedAt).toLocaleString(i18n.language)}
            {item.senderName ? ` — ${item.senderName}` : ''}
            {item.errorCode ? ` — ${t('productivity.whatsappDeliveryError', { code: item.errorCode })}` : ''}
          </li>
        ))}
      </ul>
    </>
  );
}
