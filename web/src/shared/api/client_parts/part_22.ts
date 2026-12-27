import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';
import { ApiError } from './part_0';
import { RequestOptions } from './part_1';
import { DEFAULT_RETRIES } from './part_8';
import { DEFAULT_RETRY_DELAY_MS } from './part_9';
import { RETRYABLE_STATUSES } from './part_10';
import { SAFE_METHODS } from './part_11';
import { TimeoutError } from './part_12';
import { sleep } from './part_13';
import { retryDelay } from './part_15';
import { refreshSession } from './part_16';
import { send } from './part_18';
import { api } from './part_21';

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
