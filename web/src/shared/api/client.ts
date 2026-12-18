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

let refreshing: Promise<boolean> | null = null;

/** Trades the HttpOnly refresh cookie for a new access token. Shared by concurrent callers. */
export async function refreshSession(): Promise<boolean> {
  refreshing ??= fetch(`${env.apiUrl}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { ...CSRF_HEADERS },
  })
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
  return fetch(`${env.apiUrl}${path}`, {
    method: opts.method ?? 'GET',
    headers,
    ...(opts.withCookies ? { credentials: 'include' as const } : {}),
    ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
  });
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  let res: Response;
  try {
    res = await send(path, opts);
    if (res.status === 401 && !opts.anonymous && (await refreshSession())) res = await send(path, opts);
  } catch {
    throw new ApiError(0, 'network');
  }
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => null)) as { error?: { code: string; fields?: Record<string, string> } } | null;
  if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? 'unknown', data?.error?.fields);
  return data as T;
}

export async function uploadFile<T>(path: string, file: File, fields: Record<string, string> = {}): Promise<T> {
  const sendOnce = () => {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    form.append('file', file);
    const access = tokenStore.getAccess();
    return fetch(`${env.apiUrl}${path}`, {
      method: 'POST',
      headers: access ? { authorization: `Bearer ${access}` } : {},
      body: form,
    });
  };
  let res = await sendOnce();
  if (res.status === 401 && (await refreshSession())) res = await sendOnce();
  const data = (await res.json().catch(() => null)) as { error?: { code: string; fields?: Record<string, string> } } | null;
  if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? 'unknown', data?.error?.fields);
  return data as T;
}

export async function fetchBlobUrl(path: string): Promise<string | null> {
  const sendOnce = () => {
    const access = tokenStore.getAccess();
    return fetch(`${env.apiUrl}${path}`, { headers: access ? { authorization: `Bearer ${access}` } : {} });
  };
  let res = await sendOnce();
  if (res.status === 401 && (await refreshSession())) res = await sendOnce();
  if (!res.ok) return null;
  return URL.createObjectURL(await res.blob());
}

export async function downloadFile(path: string, fileName: string): Promise<void> {
  const sendOnce = () => {
    const access = tokenStore.getAccess();
    return fetch(`${env.apiUrl}${path}`, { headers: access ? { authorization: `Bearer ${access}` } : {} });
  };
  let res = await sendOnce();
  if (res.status === 401 && (await refreshSession())) res = await sendOnce();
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
