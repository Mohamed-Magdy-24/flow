/**
 * The outbound destination registry as the screen reads it: one exact
 * scheme/host/port/base path an administrator approved, is still deciding,
 * or revoked. Pending and revoked mean Flow makes no call to that address.
 * Raw payloads are judged here, once; components only ever see these DTOs.
 */
export const DestinationStatus = {
  Pending: 'pending',
  Approved: 'approved',
  Revoked: 'revoked',
} as const;
export type DestinationStatus = (typeof DestinationStatus)[keyof typeof DestinationStatus];

export const DestinationPurpose = {
  ODataSource: 'odata_source',
  IntegrationEndpoint: 'integration_endpoint',
  AutomationWebhook: 'automation_webhook',
  Manual: 'manual',
} as const;
export type DestinationPurpose = (typeof DestinationPurpose)[keyof typeof DestinationPurpose];

export const DESTINATION_PURPOSES: readonly DestinationPurpose[] = [
  DestinationPurpose.ODataSource,
  DestinationPurpose.IntegrationEndpoint,
  DestinationPurpose.AutomationWebhook,
  DestinationPurpose.Manual,
];

export interface OutboundDestinationDto {
  readonly id: string;
  readonly label: string;
  readonly scheme: 'http' | 'https';
  readonly host: string;
  readonly port: number;
  readonly basePath: string;
  readonly allowPrivate: boolean;
  readonly purpose: DestinationPurpose;
  readonly note: string | null;
  readonly requestedByName: string | null;
  readonly createdAt: string;
  readonly status: DestinationStatus;
}

/** What saving a source or endpoint answers about its destination. */
export interface DestinationRefDto {
  readonly id: string;
  readonly status: DestinationStatus;
}

function parseStatus(value: unknown): DestinationStatus | null {
  return value === DestinationStatus.Pending ||
    value === DestinationStatus.Approved ||
    value === DestinationStatus.Revoked
    ? value
    : null;
}

function parsePurpose(value: unknown): DestinationPurpose {
  return DESTINATION_PURPOSES.includes(value as DestinationPurpose)
    ? (value as DestinationPurpose)
    : DestinationPurpose.Manual;
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/** One registry row from the wire, or null when it is not a row this screen can judge. */
export function outboundDestinationFromPayload(raw: unknown): OutboundDestinationDto | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as { [key: string]: unknown };
  const status = parseStatus(row.status);
  const id = text(row.id);
  const label = text(row.label);
  const host = text(row.host);
  if (!status || !id || !label || !host) return null;
  return {
    id,
    label,
    scheme: row.scheme === 'https' ? 'https' : 'http',
    host,
    port: typeof row.port === 'number' ? row.port : row.scheme === 'https' ? 443 : 80,
    basePath: text(row.basePath) ?? '/',
    allowPrivate: row.allowPrivate === true,
    purpose: parsePurpose(row.purpose),
    note: text(row.note),
    requestedByName: text(row.requestedByName),
    createdAt: text(row.createdAt) ?? '',
    status,
  };
}

/** The {destination:{id,status}} a source/endpoint save returns, judged the same way. */
export function destinationRefFromPayload(raw: unknown): DestinationRefDto | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as { [key: string]: unknown };
  const status = parseStatus(row.status);
  const id = text(row.id);
  return status && id ? { id, status } : null;
}

export function destinationStatusTone(status: DestinationStatus): 'success' | 'warning' | 'danger' {
  if (status === DestinationStatus.Approved) return 'success';
  if (status === DestinationStatus.Revoked) return 'danger';
  return 'warning';
}

/** Only an approved destination may be called; pending and revoked make zero outbound calls. */
export function destinationCanCall(status: DestinationStatus | undefined): boolean {
  return status === DestinationStatus.Approved;
}

function contains(destination: OutboundDestinationDto, url: URL): boolean {
  const scheme = url.protocol === 'https:' ? 'https' : url.protocol === 'http:' ? 'http' : '';
  if (scheme !== destination.scheme) return false;
  if (url.hostname.toLowerCase().replace(/\.$/, '') !== destination.host) return false;
  const port = url.port ? Number(url.port) : scheme === 'https' ? 443 : 80;
  if (port !== destination.port) return false;
  const path = url.pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/';
  if (destination.basePath === '/') return true;
  return path === destination.basePath || path.startsWith(`${destination.basePath}/`);
}

/**
 * The row governing one configured address: the longest containing base path
 * wins, mirroring the server, so a revoked narrow row is never hidden behind
 * a wider approval.
 */
export function governingDestination(
  destinations: readonly OutboundDestinationDto[],
  rawUrl: string,
): OutboundDestinationDto | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  let best: OutboundDestinationDto | null = null;
  for (const destination of destinations) {
    if (!contains(destination, url)) continue;
    if (!best || destination.basePath.length > best.basePath.length) best = destination;
  }
  return best;
}
