import { RequestOptions } from './RequestOptions';
import { SAFE_METHODS } from './clientConfig';

export function writeLockKey(path: string, opts: RequestOptions): string | null {
  const method = (opts.method ?? 'GET').toUpperCase();
  if (SAFE_METHODS.has(method)) return null;
  return `${method} ${path} ${opts.idempotencyKey ?? ''} ${JSON.stringify(opts.body ?? null)}`;
}
