import { z } from 'zod';
import { type PushConfig as _PushConfig } from '../push-config.js';

export type { PushConfig } from '../push-config.js';

export const optionalInt = (def: number, min: number, max: number) =>
  z.preprocess((v) => (v === '' || v === null ? undefined : v), z.coerce.number().int().min(min).max(max).default(def));

export const PLACEHOLDER_FRAGMENTS = ['change-me', 'changeme', 'replace-with', 'placeholder', 'example', 'secret', 'password'];

export function isWeakSecret(value: string): boolean {
  const lower = value.toLowerCase();
  if (PLACEHOLDER_FRAGMENTS.some((f) => lower.includes(f))) return true;
  return new Set(value).size < 10;
}

export function parseCorsOrigins(value: string): string[] | null {
  const entries = value.split(',').map((o) => o.trim());
  if (entries.length === 0 || entries.some((o) => o === '' || o === '*' || o === 'null')) return null;
  const origins: string[] = [];
  for (const entry of entries) {
    let url: URL;
    try { url = new URL(entry); } catch { return null; }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (url.username || url.password || url.search || url.hash) return null;
    if (url.pathname !== '' && url.pathname !== '/') return null;
    if (!origins.includes(url.origin)) origins.push(url.origin);
  }
  return origins;
}

export const POOL_DEFAULTS = { max: 20, idleTimeoutMs: 30_000, statementTimeoutMs: 30_000, connectTimeoutMs: 10_000 } as const;

export const ARGON2_DEFAULTS = { memoryKib: 19_456, timeCost: 2, parallelism: 1 } as const;

export const LIMIT_DEFAULTS = { loginMaxFailures: 5, loginLockMinutes: 15, rateLimitPerMinute: 300, loginRateLimitPerMinute: 10 } as const;
