import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';
import { ApiError } from './ApiError';
import { DOWNLOAD_TIMEOUT_MS, DEFAULT_RETRIES, DEFAULT_RETRY_DELAY_MS, RETRYABLE_STATUSES } from './clientConfig';
import { TimeoutError } from './TimeoutError';
import { sleep } from './Sleep';
import { fetchWithTimeout } from './FetchWithTimeout';
import { retryDelay } from './RetryDelay';
import { refreshSession } from './RefreshSession';

export async function fetchRead(path: string): Promise<Response> {
  const sendOnce = () => {
    const access = tokenStore.getAccess();
    return fetchWithTimeout(
      `${env.apiUrl}${path}`,
      { headers: access ? { authorization: `Bearer ${access}` } : {} },
      DOWNLOAD_TIMEOUT_MS,
    );
  };
  for (let attempt = 0; ; attempt += 1) {
    try {
      let res = await sendOnce();
      if (res.status === 401 && (await refreshSession())) res = await sendOnce();
      if (RETRYABLE_STATUSES.has(res.status) && attempt < DEFAULT_RETRIES) {
        await sleep(retryDelay(attempt, DEFAULT_RETRY_DELAY_MS, res));
        continue;
      }
      return res;
    } catch (err) {
      if (attempt < DEFAULT_RETRIES) {
        await sleep(retryDelay(attempt, DEFAULT_RETRY_DELAY_MS));
        continue;
      }
      throw new ApiError(0, err instanceof TimeoutError ? 'timeout' : 'network');
    }
  }
}
