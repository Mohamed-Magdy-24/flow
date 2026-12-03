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
}

let refreshing: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  const refreshToken = tokenStore.getRefresh();
  if (!refreshToken) return false;
  refreshing ??= fetch(`${env.apiUrl}/auth/refresh`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
    .then(async (res) => {
      if (!res.ok) {
        tokenStore.clear();
        return false;
      }
      const pair = (await res.json()) as { accessToken: string; refreshToken: string };
      tokenStore.set(pair.accessToken, pair.refreshToken);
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
  return fetch(`${env.apiUrl}${path}`, {
    method: opts.method ?? 'GET',
    headers,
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

export async function uploadFile<T>(path: string, file: File): Promise<T> {
  const sendOnce = () => {
    const form = new FormData();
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
  const data = (await res.json().catch(() => null)) as { error?: { code: string } } | null;
  if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? 'unknown');
  return data as T;
}

export async function downloadFile(path: string, fileName: string): Promise<void> {
  const sendOnce = () => {
    const access = tokenStore.getAccess();
    return fetch(`${env.apiUrl}${path}`, { headers: access ? { authorization: `Bearer ${access}` } : {} });
  };
  let res = await sendOnce();
  if (res.status === 401 && (await refreshSession())) res = await sendOnce();
  if (!res.ok) throw new ApiError(res.status, 'unknown');
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
