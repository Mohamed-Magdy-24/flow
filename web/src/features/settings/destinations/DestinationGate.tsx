import {
  governingDestination,
  type DestinationRefDto,
  type DestinationStatus as DestinationStatusValue,
} from './destinationDto';
import { DestinationBlockedReason, DestinationStatusBadge } from './DestinationStatusBadge';
import { useOutboundDestinations } from './useOutboundDestinations';

/**
 * The destination state of one configured address, from whichever answer
 * the screen honestly has: the save that just registered it, or — for an
 * administrator — the registry list. With neither, nothing is claimed.
 */
export function useDestinationStatus(
  isAdmin: boolean,
  url: string,
  sessionRef?: DestinationRefDto,
): DestinationStatusValue | undefined {
  const destinations = useOutboundDestinations(isAdmin);
  if (isAdmin) {
    const governing = governingDestination(destinations, url);
    if (governing) return governing.status;
  }
  return sessionRef?.status;
}

export function DestinationGateBadge({
  isAdmin,
  url,
  sessionRef,
}: {
  isAdmin: boolean;
  url: string;
  sessionRef?: DestinationRefDto;
}) {
  const status = useDestinationStatus(isAdmin, url, sessionRef);
  if (!status) return null;
  return (
    <>
      <DestinationStatusBadge status={status} />
      <DestinationBlockedReason status={status} />
    </>
  );
}
