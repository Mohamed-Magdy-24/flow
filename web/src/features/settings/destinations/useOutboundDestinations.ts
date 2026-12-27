import { useQuery } from '@tanstack/react-query';
import { OUTBOUND_DESTINATIONS_KEY, destinationApi } from './destinationApi';
import type { OutboundDestinationDto } from './destinationDto';

/**
 * The registry list is an administrator read; for anyone else the query
 * stays off and the screen works from the save/request answers instead.
 */
export function useOutboundDestinations(isAdmin: boolean): OutboundDestinationDto[] {
  const query = useQuery({
    queryKey: OUTBOUND_DESTINATIONS_KEY,
    queryFn: () => destinationApi.list(),
    enabled: isAdmin,
  });
  return query.data ?? [];
}
