import type { OidcConfig } from '../../config/oidc-config.js';
import { OidcProviderError, type OidcFetch } from './oidc-types.js';

const MAX_RESPONSE_BYTES = 262_144;

/** A provider answer as a JSON object; every field is read as unknown and checked by its caller. */
export interface ProviderJson {
  readonly [field: string]: unknown;
}

/**
 * One bounded call to the identity provider: no redirect following (a
 * provider endpoint that redirects is not the endpoint discovery named),
 * a hard timeout, and a size cap before parsing. Any failure is an
 * OidcProviderError with no provider body in it, so nothing the provider
 * said can leak into a log or a response.
 */
export async function fetchProviderJson(
  config: OidcConfig,
  fetchFn: OidcFetch,
  url: string,
  init: RequestInit,
): Promise<ProviderJson> {
  let response: Response;
  try {
    response = await fetchFn(url, {
      ...init,
      redirect: 'error',
      signal: AbortSignal.timeout(config.httpTimeoutMs),
    });
  } catch {
    throw new OidcProviderError('identity provider unreachable');
  }
  const text = await response.text().catch(() => '');
  if (text.length > MAX_RESPONSE_BYTES) throw new OidcProviderError('identity provider response too large');
  if (!response.ok) throw new OidcProviderError(`identity provider answered ${response.status}`);
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new OidcProviderError('identity provider answered nonsense');
    }
    return parsed as ProviderJson;
  } catch (error) {
    if (error instanceof OidcProviderError) throw error;
    throw new OidcProviderError('identity provider answered nonsense');
  }
}
