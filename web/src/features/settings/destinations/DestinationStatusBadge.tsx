import { useTranslation } from 'react-i18next';
import { Badge } from '../../../design-system/components';
import {
  DestinationStatus,
  destinationStatusTone,
  type DestinationStatus as DestinationStatusValue,
} from './destinationDto';

/** The registry's word on one address: approved, waiting, or revoked. */
export function DestinationStatusBadge({ status }: { status: DestinationStatusValue }) {
  const { t } = useTranslation();
  return <Badge tone={destinationStatusTone(status)}>{t(`destinations.statusKind.${status}`)}</Badge>;
}

/**
 * Why an address cannot be called yet, in plain words next to the disabled
 * action it blocks. Approved needs no explanation and renders nothing.
 */
export function DestinationBlockedReason({ status }: { status: DestinationStatusValue | undefined }) {
  const { t } = useTranslation();
  if (status === DestinationStatus.Pending) {
    return <span className="integrations__hint">{t('destinations.pendingReason')}</span>;
  }
  if (status === DestinationStatus.Revoked) {
    return <span className="integrations__hint">{t('destinations.revokedReason')}</span>;
  }
  return null;
}
