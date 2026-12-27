import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';
import { ApiError } from './part_0';
import { UPLOAD_TIMEOUT_MS } from './part_6';
import { TimeoutError } from './part_12';
import { fetchWithTimeout } from './part_14';
import { refreshSession } from './part_16';
import { send } from './part_18';
import { inFlightWrites } from './part_19';
import { api } from './part_21';

export async function uploadFile<T>(path: string, file: File, fields: {[key: string]: string} = {}): Promise<T> {
  // The same file sent twice at once is one upload; a second send after the
  // first settles is a deliberate new attachment and goes through.
  const key = `UPLOAD ${path} ${file.name} ${file.size} ${file.lastModified} ${JSON.stringify(fields)}`;
  const existing = inFlightWrites.get(key);
  if (existing) return existing as Promise<T>;
  const promise = (async (): Promise<T> => {
    const sendOnce = () => {
      const form = new FormData();
      for (const [k, v] of Object.entries(fields)) form.append(k, v);
      form.append('file', file);
      const access = tokenStore.getAccess();
      return fetchWithTimeout(
        `${env.apiUrl}${path}`,
        { method: 'POST', headers: access ? { authorization: `Bearer ${access}` } : {}, body: form },
        UPLOAD_TIMEOUT_MS,
      );
    };
    let res: Response;
    try {
      res = await sendOnce();
      if (res.status === 401 && (await refreshSession())) res = await sendOnce();
    } catch (err) {
      throw new ApiError(0, err instanceof TimeoutError ? 'timeout' : 'network');
    }
    const data = (await res.json().catch(() => null)) as { error?: { code: string; fields?: {[key: string]: string} } } | null;
    if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? 'unknown', data?.error?.fields);
    return data as T;
  })();
  inFlightWrites.set(key, promise);
  const release = () => {
    if (inFlightWrites.get(key) === promise) inFlightWrites.delete(key);
  };
  promise.then(release, release);
  return promise;
}
