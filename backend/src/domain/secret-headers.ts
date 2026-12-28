/**
 * Header names whose values are credential material. Endpoint/source
 * headers are sealed whole and masked in DTOs (sealed-headers.ts,
 * migration 122), and automation webhook headers are sealed whole in
 * the definition jsonb (migration 124); this name list remains the
 * shared vocabulary for recognising a credential header by name.
 */
const SECRET_HEADER_NAMES = new Set([
  'authorization',
  'proxy-authorization',
  'cookie',
  'x-api-key',
  'api-key',
  'x-auth-token',
  'x-access-token',
]);

export const REDACTED_HEADER_VALUE = '•••';

export function isSecretHeaderName(name: string): boolean {
  return SECRET_HEADER_NAMES.has(name.trim().toLowerCase());
}

/** A copy of the headers with credential values replaced, for DTOs. */
export function redactSecretHeaders(
  headers: { [key: string]: string } | null | undefined,
): { [key: string]: string } {
  const out: { [key: string]: string } = {};
  for (const [name, value] of Object.entries(headers ?? {})) {
    out[name] = isSecretHeaderName(name) ? REDACTED_HEADER_VALUE : value;
  }
  return out;
}
