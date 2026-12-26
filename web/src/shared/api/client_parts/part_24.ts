import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';
import { ApiError } from './part_0';
import { DOWNLOAD_TIMEOUT_MS } from './part_7';
import { DEFAULT_RETRIES } from './part_8';
import { DEFAULT_RETRY_DELAY_MS } from './part_9';
import { RETRYABLE_STATUSES } from './part_10';
import { TimeoutError } from './part_12';
import { sleep } from './part_13';
import { fetchWithTimeout } from './part_14';
import { retryDelay } from './part_15';
import { refreshSession } from './part_16';
import { send } from './part_18';
import { api } from './part_21';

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
