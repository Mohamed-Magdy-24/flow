import { RequestOptions } from './RequestOptions';
import { inFlightWrites } from './clientConfig';
import { writeLockKey } from './WriteLockKey';
import { apiOnce } from './ApiOnce';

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
