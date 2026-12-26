import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';
import { RequestOptions } from './part_1';
import { inFlightWrites } from './part_19';
import { writeLockKey } from './part_20';
import { apiOnce } from './part_22';

export function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const key = writeLockKey(path, opts);
  if (key) {
    const existing = inFlightWrites.get(key);
    if (existing) return existing as Promise<T>;
  }
  const promise = apiOnce<T>(path, opts);
  if (key) {
    inFlightWrites.set(key, promise);
    const release = () => {
      if (inFlightWrites.get(key) === promise) inFlightWrites.delete(key);
    };
    promise.then(release, release);
  }
  return promise;
}
