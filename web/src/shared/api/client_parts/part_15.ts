import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';

export function retryDelay(attempt: number, baseMs: number, res?: Response): number {
  const header = res?.headers.get('retry-after');
  const seconds = header ? Number(header) : NaN;
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 5_000);
  return baseMs * 2 ** attempt + Math.random() * baseMs;
}
