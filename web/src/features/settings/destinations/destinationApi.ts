import { api } from '../../../shared/api/client';
import {
  outboundDestinationFromPayload,
  type DestinationPurpose,
  type DestinationStatus,
  type OutboundDestinationDto,
} from './destinationDto';

/**
 * The registry's four routes. Listing and deciding are administrator acts
 * (admin.integrations); requesting registers a pending destination and is
 * open to any signed-in account. No route here makes an outbound call.
 */
export const destinationApi = {
  async list(status?: DestinationStatus): Promise<OutboundDestinationDto[]> {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    const body = await api<{ items: unknown[] }>(`/outbound-destinations${query}`);
    return body.items
      .map(outboundDestinationFromPayload)
      .filter((row): row is OutboundDestinationDto => row !== null);
  },

  async request(input: {
    url: string;
    purpose: DestinationPurpose;
    note: string | null;
  }): Promise<OutboundDestinationDto> {
    const body = await api<unknown>('/outbound-destinations', { method: 'POST', body: input });
    const destination = outboundDestinationFromPayload(body);
    if (!destination) throw new Error('The destination answer could not be read');
    return destination;
  },

  async approve(id: string, allowPrivate: boolean): Promise<OutboundDestinationDto> {
    const body = await api<unknown>(`/outbound-destinations/${id}/approve`, {
      method: 'POST',
      body: { allowPrivate },
    });
    const destination = outboundDestinationFromPayload(body);
    if (!destination) throw new Error('The destination answer could not be read');
    return destination;
  },

  /** Revoking a pending row is the rejection; revoking an approved row stops its calls. */
  async revoke(id: string): Promise<OutboundDestinationDto> {
    const body = await api<unknown>(`/outbound-destinations/${id}/revoke`, {
      method: 'POST',
      body: {},
    });
    const destination = outboundDestinationFromPayload(body);
    if (!destination) throw new Error('The destination answer could not be read');
    return destination;
  },
};

export const OUTBOUND_DESTINATIONS_KEY = ['outbound-destinations'] as const;
