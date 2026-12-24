import { env } from '../../config/env';
import { tokenStore } from '../auth/token-store';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly fields?: Record<string, string>,
  ) {
    super(code);
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  siteId?: string | null;
  anonymous?: boolean;
  /** Sends the HttpOnly refresh cookie and the CSRF header (login, refresh, logout only). */
  withCookies?: boolean;
  /**
   * One key per intended creation (document create): a retry with the same
   * key and body replays the first answer instead of creating a duplicate.
   * The caller keeps the key while the body is unchanged and mints a new one
   * when the body changes.
   */
  idempotencyKey?: string;
  /** Per-attempt deadline. Defaults to {@link DEFAULT_TIMEOUT_MS}. */
  timeoutMs?: number;
  /**
   * Extra attempts after a network failure, a timeout or a 502/503/504.
   * Only ever honoured for a request that is safe to repeat -- a read, or a
   * write carrying an idempotency key. A plain write is never replayed by
   * the client: the first attempt may have landed and only its answer was
   * lost, and repeating it could create the thing twice.
   */
  retries?: number;
  /** Base backoff between attempts (tests shrink it). */
  retryDelayMs?: number;
}

/**
 * A fresh idempotency key for one intended creation. Uniqueness is all it
 * needs -- the server scopes it to the account and binds it to the request
 * body -- so where crypto.randomUUID is unavailable (a plain-HTTP LAN
 * deployment is not a secure context) a timestamp and random suffix serve.
 */
export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

/** Header the backend requires on cookie-based auth calls; a cross-site form cannot set it. */
export const CSRF_HEADERS = { 'x-requested-with': 'flow' } as const;

/** No request may hang forever behind a spinner: every attempt has a deadline. */
export const DEFAULT_TIMEOUT_MS = 20_000;
const REFRESH_TIMEOUT_MS = 10_000;
const UPLOAD_TIMEOUT_MS = 120_000;
const DOWNLOAD_TIMEOUT_MS = 60_000;
const DEFAULT_RETRIES = 2;
const DEFAULT_RETRY_DELAY_MS = 300;
const RETRYABLE_STATUSES = new Set([502, 503, 504]);
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

class TimeoutError extends Error {}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * fetch with a deadline. The abort is ours, so a timeout is told apart from
 * a network failure: the person is told the server did not answer in time,
 * not that it cannot be reached.
 */
async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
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

/** Backoff with jitter, honouring a short Retry-After from a busy gateway. */
function retryDelay(attempt: number, baseMs: number, res?: Response): number {
  const header = res?.headers.get('retry-after');
  const seconds = header ? Number(header) : NaN;
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 5_000);
  return baseMs * 2 ** attempt + Math.random() * baseMs;
}

let refreshing: Promise<boolean> | null = null;

/** Trades the HttpOnly refresh cookie for a new access token. Shared by concurrent callers. */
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

async function send(path: string, opts: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
  const access = tokenStore.getAccess();
  if (access && !opts.anonymous) headers.authorization = `Bearer ${access}`;
  if (opts.siteId) headers['x-active-site'] = opts.siteId;
  if (opts.withCookies) Object.assign(headers, CSRF_HEADERS);
  if (opts.idempotencyKey) headers['idempotency-key'] = opts.idempotencyKey;
  return fetchWithTimeout(
    `${env.apiUrl}${path}`,
    {
      method: opts.method ?? 'GET',
      headers,
      ...(opts.withCookies ? { credentials: 'include' as const } : {}),
      ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
    },
    opts.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  );
}

/**
 * Double-submit lock: an identical write that is already in flight is the
 * same intention (a double click, an impatient second tap, Enter held
 * down), so the second caller waits on the first answer instead of sending
 * a second request. The lock is keyed by method, path and exact body, and
 * released the moment the request settles -- repeating the action on
 * purpose afterwards still works.
 */
const inFlightWrites = new Map<string, Promise<unknown>>();

function writeLockKey(path: string, opts: RequestOptions): string | null {
  const method = (opts.method ?? 'GET').toUpperCase();
  if (SAFE_METHODS.has(method)) return null;
  return `${method} ${path} ${opts.idempotencyKey ?? ''} ${JSON.stringify(opts.body ?? null)}`;
}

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

async function apiOnce<T>(path: string, opts: RequestOptions): Promise<T> {
  const method = (opts.method ?? 'GET').toUpperCase();
  const repeatable = SAFE_METHODS.has(method) || Boolean(opts.idempotencyKey);
  const maxRetries = repeatable ? (opts.retries ?? DEFAULT_RETRIES) : 0;
  const baseDelay = opts.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;

  for (let attempt = 0; ; attempt += 1) {
    let res: Response;
    try {
      res = await send(path, opts);
      if (res.status === 401 && !opts.anonymous && (await refreshSession())) res = await send(path, opts);
    } catch (err) {
      if (attempt < maxRetries) {
        await sleep(retryDelay(attempt, baseDelay));
        continue;
      }
      throw new ApiError(0, err instanceof TimeoutError ? 'timeout' : 'network');
    }
    if (RETRYABLE_STATUSES.has(res.status) && attempt < maxRetries) {
      await sleep(retryDelay(attempt, baseDelay, res));
      continue;
    }
    if (res.status === 204) return undefined as T;
    const data = (await res.json().catch(() => null)) as { error?: { code: string; fields?: Record<string, string> } } | null;
    if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? 'unknown', data?.error?.fields);
    return data as T;
  }
}

export async function uploadFile<T>(path: string, file: File, fields: Record<string, string> = {}): Promise<T> {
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
    const data = (await res.json().catch(() => null)) as { error?: { code: string; fields?: Record<string, string> } } | null;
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

/** A read with the same deadline and retry discipline as api(). */
async function fetchRead(path: string): Promise<Response> {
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

export async function fetchBlobUrl(path: string): Promise<string | null> {
  let res: Response;
  try {
    res = await fetchRead(path);
  } catch {
    return null;
  }
  if (!res.ok) return null;
  return URL.createObjectURL(await res.blob());
}

export async function downloadFile(path: string, fileName: string): Promise<void> {
  const res = await fetchRead(path);
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: { code: string } } | null;
    throw new ApiError(res.status, data?.error?.code ?? 'unknown');
  }
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
