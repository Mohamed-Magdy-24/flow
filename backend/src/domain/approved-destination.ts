import { isBlockedAddress, isPrivateAddress, judgeOutboundUrl } from './outbound-url.js';

/**
 * An approved outbound destination: the only shape the pinned transport will
 * dial. A destination is one scheme + host + port + base path, approved as a
 * unit, so approving the NAV service at http://nav:7048/DynamicsNAV/OData
 * approves nothing else on that host, no other port, and no https downgrade
 * or upgrade the approver never saw.
 *
 * Three kinds reach the transport, and the kind says who approved it:
 *  - 'registry': a row in outbound_destinations an administrator approved.
 *    User-configured addresses (OData sources, integration endpoints,
 *    automation webhooks) only ever travel as this kind, and only while the
 *    row is approved — pending and revoked rows produce zero outbound calls.
 *  - 'operator': an address the operator put in the installation's own
 *    configuration (the ETA signing bridge, the alert webhook, overridden
 *    ETA endpoints). Configuring the server is the approval; it may live on
 *    the LAN because that is where a signing bridge lives.
 *  - 'public': a fixed public service (ETA's published endpoints, FCM) or a
 *    per-subscription Web Push endpoint. Public means public: the name must
 *    resolve to public addresses only, whatever DNS answers.
 *
 * Containment is checked on the first URL and on every redirect hop: scheme,
 * host and port must match exactly and the path must stay under basePath on a
 * segment boundary, so /DynamicsNAV/OData cannot redirect to
 * /DynamicsNAV/ODataAdmin or to another origin carrying the saved secret.
 */
export type DestinationKind = 'registry' | 'operator' | 'public';

/** A registry row waits, then is approved or revoked; only approved is dialled. */
export const DestinationStatus = { Pending: 'pending', Approved: 'approved', Revoked: 'revoked' } as const;
export type DestinationStatus = (typeof DestinationStatus)[keyof typeof DestinationStatus];
/** The states an administrator's decision can put a row into. */
export type DestinationDecisionStatus = Exclude<DestinationStatus, typeof DestinationStatus.Pending>;

export interface OutboundDestination {
  readonly kind: DestinationKind;
  readonly status: DestinationStatus;
  readonly scheme: 'http' | 'https';
  /** Lowercase hostname; IPv6 literals keep their brackets, as URL.hostname writes them. */
  readonly host: string;
  readonly port: number;
  /** Normalized: starts with '/', no trailing slash except the root itself. */
  readonly basePath: string;
  /** May this destination resolve inside the local network? Registry rows carry the approver's choice. */
  readonly allowPrivate: boolean;
  readonly id?: string;
}

/** The transport accepts only this narrowing; a pending row cannot be passed by accident. */
export type ApprovedDestination = OutboundDestination & { readonly status: typeof DestinationStatus.Approved };

export const DESTINATION_PURPOSES = ['odata_source', 'integration_endpoint', 'automation_webhook', 'manual'] as const;
export type DestinationPurpose = (typeof DESTINATION_PURPOSES)[number];

export function normalizeBasePath(pathname: string): string {
  let path = pathname || '/';
  if (!path.startsWith('/')) path = `/${path}`;
  path = path.replace(/\/{2,}/g, '/');
  if (path.length > 1) path = path.replace(/\/+$/, '');
  return path || '/';
}

export function effectivePort(url: URL): number {
  if (url.port) return Number(url.port);
  return url.protocol === 'https:' ? 443 : 80;
}

export function destinationHost(url: URL): string {
  return url.hostname.toLowerCase().replace(/\.$/, '');
}

/**
 * The destination a configured URL asks for: its own scheme/host/port and its
 * full path as the base. A source URL is a service root (records hang below
 * it) and an endpoint URL is the exact path posted to; both are contained by
 * "this path and below", which is what the approver is shown.
 */
export function destinationFromUrl(
  raw: string,
  kind: DestinationKind,
  opts: { status?: DestinationStatus; allowPrivate?: boolean; basePath?: string; id?: string } = {},
): ApprovedDestination | OutboundDestination {
  const verdict = judgeOutboundUrl(raw);
  if (!verdict.ok) throw new Error(verdict.reason);
  const url = verdict.url;
  const host = destinationHost(url);
  const bare = host.replace(/^\[|\]$/g, '');
  return {
    kind,
    status: opts.status ?? 'approved',
    scheme: url.protocol === 'https:' ? 'https' : 'http',
    host,
    port: effectivePort(url),
    basePath: normalizeBasePath(opts.basePath ?? url.pathname),
    // A destination whose host is itself private can only ever be reached
    // privately; saying so here keeps the approver's allowPrivate honest.
    allowPrivate: opts.allowPrivate ?? (kind !== 'public' && (isPrivateAddress(bare) || bare === 'localhost' || !bare.includes('.'))),
    ...(opts.id ? { id: opts.id } : {}),
  };
}

/** Operator-configured address: configuring the server is the approval. */
export function operatorDestination(raw: string, basePath?: string): ApprovedDestination {
  return destinationFromUrl(raw, 'operator', { allowPrivate: true, ...(basePath ? { basePath } : {}) }) as ApprovedDestination;
}

/** Fixed public service or Web Push endpoint: https, public resolution only. */
export function publicDestination(raw: string, basePath = '/'): ApprovedDestination {
  const dest = destinationFromUrl(raw, 'public', { allowPrivate: false, basePath }) as ApprovedDestination;
  if (dest.scheme !== 'https') throw new Error('A public destination must use https');
  return dest;
}

export function destinationLabel(dest: OutboundDestination): string {
  const port = (dest.scheme === 'https' && dest.port === 443) || (dest.scheme === 'http' && dest.port === 80)
    ? ''
    : `:${dest.port}`;
  return `${dest.scheme}://${dest.host}${port}${dest.basePath === '/' ? '' : dest.basePath}`;
}

/** True when the URL is inside the destination: same scheme/host/port, path at or below basePath. */
export function destinationContains(dest: OutboundDestination, raw: string | URL): boolean {
  let url: URL;
  try {
    url = typeof raw === 'string' ? new URL(raw) : raw;
  } catch {
    return false;
  }
  if ((url.protocol === 'https:' ? 'https' : url.protocol === 'http:' ? 'http' : '') !== dest.scheme) return false;
  if (url.username || url.password) return false;
  if (destinationHost(url) !== dest.host) return false;
  if (effectivePort(url) !== dest.port) return false;
  const path = normalizeBasePath(url.pathname);
  if (dest.basePath === '/') return true;
  return path === dest.basePath || path.startsWith(`${dest.basePath}/`);
}

/**
 * Judges one resolved address against a destination. Metadata/link-local is
 * refused for every kind; private answers need the destination to allow
 * them, so an approved public name that starts resolving inside the LAN
 * (rebinding) is refused at dial time, not trusted from approval time.
 */
export function destinationAllowsAddress(dest: OutboundDestination, address: string): boolean {
  if (isBlockedAddress(address)) return false;
  if (!dest.allowPrivate && isPrivateAddress(address)) return false;
  return true;
}

/** Longest-basePath match wins, so a revoked narrow row cannot be bypassed through a wider approval. */
export function longestContaining<T extends OutboundDestination>(dests: readonly T[], raw: string): T | null {
  let best: T | null = null;
  for (const dest of dests) {
    if (!destinationContains(dest, raw)) continue;
    if (!best || dest.basePath.length > best.basePath.length) best = dest;
  }
  return best;
}

/**
 * One OData record set as it may appear in a URL path: Company('BNF')/Purchase_Invoice.
 * Shared by the source entitySet and the mapping targetEntitySet so a push
 * target can never smuggle ../ or a second path the destination never approved.
 */
export const ENTITY_SET_PATTERN = /^[A-Za-z][A-Za-z0-9_]*(?:\('[^']{1,80}'\))?(?:\/[A-Za-z][A-Za-z0-9_]*)*$/;
export function isEntitySet(value: string): boolean {
  return value.length <= 200 && ENTITY_SET_PATTERN.test(value);
}

/** One registry row as the approver sees it. */
export interface DestinationRow extends OutboundDestination {
  readonly kind: 'registry';
  readonly id: string;
  readonly purpose: DestinationPurpose;
  readonly note: string | null;
  readonly requestedByUserId: string | null;
  readonly requestedByName: string | null;
  readonly approvedByUserId: string | null;
  readonly approvedAt: string | null;
  readonly revokedByUserId: string | null;
  readonly revokedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/** A configured address whose destination is not approved: no call was made. */
export class DestinationNotApprovedError extends Error {
  constructor(readonly status: DestinationStatus, url: string) {
    let origin = 'this address';
    try { origin = new URL(url).origin; } catch { /* keep the plain words */ }
    super(
      status === DestinationStatus.Revoked
        ? `The outbound destination for ${origin} was revoked by an administrator; no call was made`
        : `The outbound destination for ${origin} is pending administrator approval; no call was made`,
    );
    this.name = 'DestinationNotApprovedError';
  }
}
