import { useTranslation } from 'react-i18next';
import { Select } from '../../../design-system/components';
import { DestinationStatus } from './destinationDto';
import { useOutboundDestinations } from './useOutboundDestinations';

/**
 * Picking an already-approved address for a source, instead of typing it
 * again. The registry list is an administrator read, so only an
 * administrator sees the picker; anyone else types the address and saving
 * registers it as pending. Choosing fills the service address field, which
 * stays the value the source is saved with.
 */
export function DestinationSelect({
  isAdmin,
  value,
  onPick,
}: {
  isAdmin: boolean;
  value: string;
  onPick: (serviceUrl: string) => void;
}) {
  const { t } = useTranslation();
  const destinations = useOutboundDestinations(isAdmin);
  if (!isAdmin) return null;
  const approved = destinations.filter(
    (destination) => destination.status === DestinationStatus.Approved,
  );
  const picked = approved.some((destination) => destination.label === value) ? value : '';
  return (
    <Select
      label={t('destinations.selectLabel')}
      hint={t('destinations.selectHint')}
      required
      value={picked}
      onChange={(event) => {
        if (event.target.value) onPick(event.target.value);
      }}
    >
      <option value="">{t('destinations.selectNew')}</option>
      {approved.map((destination) => (
        <option key={destination.id} value={destination.label}>
          {destination.label}
        </option>
      ))}
    </Select>
  );
}
