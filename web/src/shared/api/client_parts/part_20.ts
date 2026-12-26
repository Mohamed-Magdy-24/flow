import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';
import { RequestOptions } from './part_1';
import { SAFE_METHODS } from './part_11';

export function writeLockKey(path: string, opts: RequestOptions): string | null {
  const method = (opts.method ?? 'GET').toUpperCase();
  if (SAFE_METHODS.has(method)) return null;
  return `${method} ${path} ${opts.idempotencyKey ?? ''} ${JSON.stringify(opts.body ?? null)}`;
}
