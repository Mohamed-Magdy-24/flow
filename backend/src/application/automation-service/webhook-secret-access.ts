import { REDACTED_HEADER_VALUE } from '../../domain/secret-headers.js';
import {
  HeadersUnsealableError,
  openSealedHeaders,
  type HeaderMap,
  type HeaderSealer,
} from '../../domain/sealed-headers.js';

/**
 * Engine accessor, fail-closed: headers to send for a stored config.
 * An unopenable cipher or a mask with no cipher throws instead of
 * calling without credentials or with the mask as a literal value.
 * Legacy plaintext (published before 124) returns as stored — already
 * at rest, refusing would break live workflows; next save seals it.
 */
export function openWebhookHeaders(
  sealer: HeaderSealer,
  config: { headers?: HeaderMap; headersCipher?: string | null },
): HeaderMap {
  const stored = config.headers ?? {};
  if (!config.headersCipher) {
    if (Object.values(stored).some((value) => value === REDACTED_HEADER_VALUE)) {
      throw new HeadersUnsealableError();
    }
    return { ...stored };
  }
  return openSealedHeaders(sealer, { cipher: config.headersCipher, stored }).headers;
}

/**
 * Engine accessor, fail-closed: a stored secret that does not open
 * throws instead of sending the call unauthenticated. No secret at
 * all is a legitimate configuration and returns null.
 */
export function openWebhookSecret(sealer: HeaderSealer, sealed: string | null | undefined): string | null {
  if (!sealed) return null;
  const opened = sealer.open(sealed);
  if (opened === null) throw new HeadersUnsealableError();
  return opened;
}
