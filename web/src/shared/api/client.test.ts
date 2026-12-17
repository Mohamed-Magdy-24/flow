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
    expect((init.headers as Record<string, string>)['x-requested-with']).toBe('flow');
    expect(JSON.stringify(init.body)).not.toContain('refreshToken');
  });

  it('sends the idempotency key header when the caller provides one, and only then', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ id: 'd1' }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    await api('/documents', { method: 'POST', body: { summary: 'x' }, idempotencyKey: 'key-123' });
    await api('/documents', { method: 'POST', body: { summary: 'x' } });
    const calls = fetchMock.mock.calls as unknown as [string, RequestInit][];
    expect((calls[0]?.[1].headers as Record<string, string>)['idempotency-key']).toBe('key-123');
    expect((calls[1]?.[1].headers as Record<string, string>)['idempotency-key']).toBeUndefined();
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
