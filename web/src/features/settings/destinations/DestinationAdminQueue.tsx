import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState, Select } from '../../../design-system/components';
import { DestinationStatus, type DestinationStatus as DestinationStatusValue } from './destinationDto';
import { DestinationAdminRow } from './DestinationAdminRow';
import { useOutboundDestinations } from './useOutboundDestinations';

type QueueFilter = DestinationStatusValue | '';

/** The administrator's queue: waiting addresses first, then approved and revoked. */
export function DestinationAdminQueue() {
  const { t } = useTranslation();
  const destinations = useOutboundDestinations(true);
  const [filter, setFilter] = useState<QueueFilter>(DestinationStatus.Pending);
  const visible = filter
    ? destinations.filter((destination) => destination.status === filter)
    : destinations;

  return (
    <>
      <p className="integrations__hint">{t('destinations.queueHint')}</p>
      <Select
        label={t('common.status')}
        value={filter}
        onChange={(event) => setFilter(event.target.value as QueueFilter)}
      >
        <option value="">{t('destinations.filterAll')}</option>
        <option value={DestinationStatus.Pending}>{t('destinations.statusKind.pending')}</option>
        <option value={DestinationStatus.Approved}>{t('destinations.statusKind.approved')}</option>
        <option value={DestinationStatus.Revoked}>{t('destinations.statusKind.revoked')}</option>
      </Select>
      {visible.length === 0 ? (
        <EmptyState title={t('destinations.empty')} />
      ) : (
        <ul className="integrations__endpoints">
          {visible.map((destination) => (
            <DestinationAdminRow key={destination.id} destination={destination} />
          ))}
        </ul>
      )}
    </>
  );
}
