import { ApiError } from './ApiError';
import { RequestOptions } from './RequestOptions';
import { DEFAULT_RETRIES, DEFAULT_RETRY_DELAY_MS, RETRYABLE_STATUSES, SAFE_METHODS } from './clientConfig';
import { TimeoutError } from './TimeoutError';
import { sleep } from './Sleep';
import { retryDelay } from './RetryDelay';
import { refreshSession } from './RefreshSession';
import { send } from './Send';

export async function apiOnce<T>(path: string, opts: RequestOptions): Promise<T> {
  const method = (opts.method ?? 'GET').toUpperCase();
  const repeatable = SAFE_METHODS.has(method) || Boolean(opts.idempotencyKey);
  const maxRetries = repeatable ? (opts.retries ?? DEFAULT_RETRIES) : 0;
  const baseDelay = opts.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;

  for (let attempt = 0; ; attempt += 1) {
    let res: Response;
    try {
      res = await send(path, opts);
      if (res.status === 401 && !opts.anonymous && (await refreshSession())) res = await send(path, opts);
    } catch (err) {
      if (attempt < maxRetries) {
        await sleep(retryDelay(attempt, baseDelay));
        continue;
      }
      throw new ApiError(0, err instanceof TimeoutError ? 'timeout' : 'network');
    }
    if (RETRYABLE_STATUSES.has(res.status) && attempt < maxRetries) {
      await sleep(retryDelay(attempt, baseDelay, res));
      continue;
    }
    if (res.status === 204) return undefined as T;
    const data = (await res.json().catch(() => null)) as { error?: { code: string; fields?: {[key: string]: string} } } | null;
    if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? 'unknown', data?.error?.fields);
    return data as T;
  }
}
