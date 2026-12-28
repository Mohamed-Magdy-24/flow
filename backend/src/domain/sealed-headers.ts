import { REDACTED_HEADER_VALUE } from './secret-headers.js';

/**
 * Configured integration headers (endpoint + OData source) are credential
 * material as a whole: any value may be an Authorization token or API key,
 * and a name-based guess would miss the next vendor's spelling. So the
 * whole map is sealed with the installation key (migration 122) and only
 * header names, with masked values, ever leave the server.
 *
 * Storage shape: `headers` jsonb holds names mapped to the mask,
 * `headers_cipher` holds the sealed JSON map. A pre-122 row instead has
 * plaintext in `headers` and a null cipher; readers seal it on first
 * touch (see sealed-headers-store) and the dispatch sweep migrates the
 * rest, so plaintext does not survive the upgrade in normal operation.
 */
export type HeaderMap = { [key: string]: string };

/** The slice of IntegrationSecret this module needs (structural, no layering). */
export interface HeaderSealer {
  readonly available: boolean;
  seal(plain: string): string;
  open(sealed: string | null): string | null;
}

/** What the definer accessors return: cipher plus the stored names map. */
export interface SealedHeadersRow {
  cipher: string | null;
  stored: HeaderMap;
}

export class HeadersUnsealableError extends Error {
  constructor() {
    super('Stored integration headers cannot be opened with this installation key');
    this.name = 'HeadersUnsealableError';
  }
}

function isHeaderMap(value: unknown): value is HeaderMap {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    && Object.values(value).every((v) => typeof v === 'string');
}

/**
 * Write-side validation. Headers are write-only: a masked value coming
 * back in is refused rather than stored as a literal credential, and
 * CR/LF in a name or value is header injection, never configuration.
 * Returns a field error code, or null when the map may be stored.
 */
export function headerWriteError(headers: HeaderMap): string | null {
  for (const [name, value] of Object.entries(headers)) {
    if (!name.trim() || /[\r\n:]/.test(name)) return 'bad_name';
    if (/[\r\n]/.test(value)) return 'bad_value';
    if (value === REDACTED_HEADER_VALUE) return 'masked_value';
  }
  return null;
}

/** Names with every value masked: the only header shape a DTO carries. */
export function maskAllHeaders(headers: HeaderMap | null | undefined): HeaderMap {
  const out: HeaderMap = {};
  for (const name of Object.keys(headers ?? {})) out[name] = REDACTED_HEADER_VALUE;
  return out;
}

/**
 * The two column values for a new row. Empty headers need no key and no
 * cipher; non-empty headers with no key are refused by the caller via
 * `available`, never stored in the clear.
 */
export function sealHeadersForStorage(
  sealer: HeaderSealer,
  headers: HeaderMap,
): { stored: HeaderMap; cipher: string | null } {
  if (Object.keys(headers).length === 0) return { stored: {}, cipher: null };
  return { stored: maskAllHeaders(headers), cipher: sealer.seal(JSON.stringify(headers)) };
}

/**
 * Opens an accessor row for a call path. Fail-closed: a cipher that does
 * not open (wrong/rotated key, tampering) or a denied accessor (null row)
 * throws instead of sending the call without its credentials. A legacy
 * plaintext row is returned as-is with `legacy: true` so the caller can
 * seal it into place; it is never returned to a DTO.
 */
export function openSealedHeaders(
  sealer: HeaderSealer,
  row: SealedHeadersRow | null | undefined,
): { headers: HeaderMap; legacy: boolean } {
  if (!row || !isHeaderMap(row.stored)) throw new HeadersUnsealableError();
  if (row.cipher === null) {
    const legacy = Object.values(row.stored).some((v) => v !== REDACTED_HEADER_VALUE);
    return { headers: legacy ? { ...row.stored } : {}, legacy };
  }
  const plain = sealer.open(row.cipher);
  if (plain === null) throw new HeadersUnsealableError();
  let parsed: unknown;
  try {
    parsed = JSON.parse(plain) as unknown;
  } catch {
    throw new HeadersUnsealableError();
  }
  if (!isHeaderMap(parsed)) throw new HeadersUnsealableError();
  return { headers: parsed, legacy: false };
}

/** DTO shape from an accessor row: names only, values always masked. */
export function maskedHeadersForDto(row: SealedHeadersRow | null | undefined): HeaderMap {
  if (!row || !isHeaderMap(row.stored)) return {};
  return maskAllHeaders(row.stored);
}
