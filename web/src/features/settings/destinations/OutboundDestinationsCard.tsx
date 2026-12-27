import { useTranslation } from 'react-i18next';
import { Card } from '../../../design-system/components';
import { DestinationAdminQueue } from './DestinationAdminQueue';
import { DestinationRequestForm } from './DestinationRequestForm';

/**
 * Every address Flow may call, in one place on the integrations screen:
 * anyone who connects a system can ask for an address to be approved, and
 * an integration administrator decides the queue. Until an address is
 * approved, Flow makes no call to it.
 */
export function OutboundDestinationsCard({ isAdmin }: { isAdmin: boolean }) {
  const { t } = useTranslation();
  return (
    <Card title={t('destinations.title')}>
      <p className="integrations__hint">{t('destinations.hint')}</p>
      <DestinationRequestForm />
      {isAdmin && (
        <>
          <h3>{t('destinations.queueTitle')}</h3>
          <DestinationAdminQueue />
        </>
      )}
    </Card>
  );
}
