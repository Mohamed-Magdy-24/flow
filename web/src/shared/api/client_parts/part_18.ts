import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';
import { RequestOptions } from './part_1';
import { CSRF_HEADERS } from './part_3';
import { DEFAULT_TIMEOUT_MS } from './part_4';
import { fetchWithTimeout } from './part_14';
import { api } from './part_21';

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
