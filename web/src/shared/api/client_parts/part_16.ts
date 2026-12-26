import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';
import { CSRF_HEADERS } from './part_3';
import { REFRESH_TIMEOUT_MS } from './part_5';
import { fetchWithTimeout } from './part_14';
import { api } from './part_21';

let refreshing: Promise<boolean> | null = null;

export async function refreshSession(): Promise<boolean> {
  refreshing ??= fetchWithTimeout(
    `${env.apiUrl}/auth/refresh`,
    { method: 'POST', credentials: 'include', headers: { ...CSRF_HEADERS } },
    REFRESH_TIMEOUT_MS,
  )
    .then(async (res) => {
      if (!res.ok) {
        tokenStore.clear();
        return false;
      }
      const pair = (await res.json()) as { accessToken: string };
      tokenStore.set(pair.accessToken);
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}
