import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';
import { TimeoutError } from './part_12';

export async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (controller.signal.aborted) throw new TimeoutError('timeout');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
