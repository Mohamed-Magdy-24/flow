import { can } from '../../domain/capabilities.js';
import { invalid } from '../../shared/errors.js';
import { DestinationNotApprovedError, type DestinationGate } from '../outbound-destination-service.js';
import type { Principal } from '../../domain/authorization.js';

/**
 * The Navision link has two layers, and they are refused separately by name.
 *
 * The server ADDRESS belongs to the company: an integration administrator sets it once, with the
 * connection test beside it, and the outbound registry clears it. Everyone else's own link only ever
 * uses that address, so a normal user cannot point a link at a server nobody cleared.
 *
 * A personal link is one person's Navision account: without their own username and password it can
 * only fail later, so it is refused at save with the field that is missing.
 */
export async function assertNavisionLinkShape(
  destinations: DestinationGate,
  p: Principal,
  input: { serviceUrl: string; authUsername?: string | null | undefined; secret?: string | null | undefined },
  authMode: string,
  siteId: string | null,
): Promise<void> {
  if (!can(p, 'admin.integrations')) {
    try {
      await destinations.requireApproved(input.serviceUrl, 'odata_source', p.id);
    } catch (err) {
      if (!(err instanceof DestinationNotApprovedError)) throw err;
      throw invalid(
        'The Navision server address is set by an integration administrator; your own link uses that address',
        { serviceUrl: 'address_is_administrators' },
      );
    }
  }
  if (siteId !== null && (authMode === 'none' || !input.authUsername?.trim() || !input.secret)) {
    throw invalid('A personal link needs your own Navision username and password', { authMode: 'credentials_required' });
  }
}
