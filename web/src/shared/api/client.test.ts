import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, newIdempotencyKey } from './client';
import { tokenStore } from '../auth/token-store';

describe('api client cookie auth', () => {
  beforeEach(() => {
    tokenStore.clear();
    vi.restoreAllMocks();
  });
  afterEach(() => vi.restoreAllMocks());

  it('sends credentials and the CSRF header on cookie calls and never reads a refresh token', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ accessToken: 'x', expiresIn: 900 }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await api('/auth/login', { method: 'POST', body: { email: 'a@b.c', password: 'p' }, anonymous: true, withCookies: true });
    const init = (fetchMock.mock.calls as unknown as [string, RequestInit][])[0]?.[1] ?? {};
    expect(init.credentials).toBe('include');
    expect((init.headers as {[key: string]: string})['x-requested-with']).toBe('flow');
    expect(JSON.stringify(init.body)).not.toContain('refreshToken');
  });

  it('sends the idempotency key header when the caller provides one, and only then', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ id: 'd1' }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    await api('/documents', { method: 'POST', body: { summary: 'x' }, idempotencyKey: 'key-123' });
    await api('/documents', { method: 'POST', body: { summary: 'x' } });
    const calls = fetchMock.mock.calls as unknown as [string, RequestInit][];
    expect((calls[0]?.[1].headers as {[key: string]: string})['idempotency-key']).toBe('key-123');
    expect((calls[1]?.[1].headers as {[key: string]: string})['idempotency-key']).toBeUndefined();
  });

  it('mints distinct idempotency keys', () => {
    expect(newIdempotencyKey()).not.toBe(newIdempotencyKey());
    expect(newIdempotencyKey().length).toBeGreaterThan(8);
  });

  it('does not send credentials on ordinary API calls', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({}), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await api('/me');
    const init = (fetchMock.mock.calls as unknown as [string, RequestInit][])[0]?.[1] ?? {};
    expect(init.credentials).toBeUndefined();
  });
});

describe('api client timeout, retry and double-submit lock', () => {
  beforeEach(() => {
    tokenStore.clear();
    vi.restoreAllMocks();
  });
  afterEach(() => vi.restoreAllMocks());

  const ok = (body: unknown = { ok: true }) => new Response(JSON.stringify(body), { status: 200 });

  it('times out instead of hanging, and says timeout rather than network', async () => {
    const fetchMock = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    await expect(api('/me', { timeoutMs: 10, retries: 0 })).rejects.toMatchObject({ status: 0, code: 'timeout' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries a read after a network failure and a 503, then succeeds', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(new Response('busy', { status: 503, headers: { 'retry-after': '0' } }))
      .mockResolvedValueOnce(ok({ id: 'me' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(api('/me', { retryDelayMs: 1 })).resolves.toEqual({ id: 'me' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('never replays a plain write: it may have landed and only the answer was lost', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('offline'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(api('/documents', { method: 'POST', body: { summary: 'x' }, retryDelayMs: 1 })).rejects.toMatchObject({ code: 'network' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries a write that carries an idempotency key, with the same key', async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(ok({ id: 'd1' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(
      api('/documents', { method: 'POST', body: { summary: 'x' }, idempotencyKey: 'key-9', retryDelayMs: 1 }),
    ).resolves.toEqual({ id: 'd1' });
    const calls = fetchMock.mock.calls as unknown as [string, RequestInit][];
    expect(calls).toHaveLength(2);
    for (const call of calls) expect((call[1].headers as {[key: string]: string})['idempotency-key']).toBe('key-9');
  });

  it('does not retry a refusal the server decided (4xx)', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ error: { code: 'validation_failed' } }), { status: 422 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(api('/me', { retryDelayMs: 1 })).rejects.toMatchObject({ status: 422, code: 'validation_failed' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('locks an identical write already in flight: one request, both callers get its answer', async () => {
    let release!: (res: Response) => void;
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => { release = resolve; }));
    vi.stubGlobal('fetch', fetchMock);
    const first = api('/documents/1/submit', { method: 'POST', body: { version: 1 } });
    const second = api('/documents/1/submit', { method: 'POST', body: { version: 1 } });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    release(ok({ done: true }));
    await expect(first).resolves.toEqual({ done: true });
    await expect(second).resolves.toEqual({ done: true });
    // The lock is released on settle: a deliberate repeat afterwards sends again.
    const fetchMock2 = vi.fn(async () => ok({ done: true }));
    vi.stubGlobal('fetch', fetchMock2);
    await api('/documents/1/submit', { method: 'POST', body: { version: 1 } });
    expect(fetchMock2).toHaveBeenCalledTimes(1);
  });

  it('does not lock a different write behind the first', async () => {
    const fetchMock = vi.fn(async () => ok());
    vi.stubGlobal('fetch', fetchMock);
    await Promise.all([
      api('/documents/1/submit', { method: 'POST', body: { version: 1 } }),
      api('/documents/1/submit', { method: 'POST', body: { version: 2 } }),
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
