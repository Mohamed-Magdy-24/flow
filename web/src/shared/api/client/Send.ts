import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';
import { RequestOptions } from './RequestOptions';
import { CSRF_HEADERS, DEFAULT_TIMEOUT_MS } from './clientConfig';
import { fetchWithTimeout } from './FetchWithTimeout';

export async function send(path: string, opts: RequestOptions): Promise<Response> {
  const headers: {[key: string]: string} = {};
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
  const access = tokenStore.getAccess();
  if (access && !opts.anonymous) headers.authorization = `Bearer ${access}`;
  if (opts.siteId) headers['x-active-site'] = opts.siteId;
  if (opts.withCookies) Object.assign(headers, CSRF_HEADERS);
  if (opts.idempotencyKey) headers['idempotency-key'] = opts.idempotencyKey;
  return fetchWithTimeout(
    `${env.apiUrl}${path}`,
    {
      method: opts.method ?? 'GET',
      headers,
      ...(opts.withCookies ? { credentials: 'include' as const } : {}),
      ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
    },
    opts.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  );
}
