import { describe, expect, it } from 'vitest';
import { EtaPortalClient, PortalRefused } from '../../../src/infrastructure/eta/portal-client.js';

export interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

export function scriptedFetch(script: readonly (Response | Error | string)[]): { fetchImpl: typeof fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? 'GET',
      headers: { ...((init?.headers ?? {}) as Record<string, string>) },
      body: init?.body === undefined ? undefined : String(init.body),
    });
    const next = script[calls.length - 1];
    if (next === undefined) throw new Error(`scriptedFetch: no scripted answer for call ${calls.length}`);
    if (next instanceof Error || typeof next === 'string') throw next;
    return next;
  };
  return { fetchImpl, calls };
}

export const json = (status: number, body: unknown, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

export const LAN = 'http://127.0.0.1:9';

export const LAN_OTHER = 'http://127.0.0.1:10';

describe('the Tax Portal client over pinned outbound', () => {
const portalWith = (script: readonly (Response | Error | string)[]) => {
    const { fetchImpl, calls } = scriptedFetch(script);
    const client = new EtaPortalClient({
      endpoints: { preproduction: LAN, production: LAN_OTHER },
      fetchImpl,
      timeoutMs: 5_000,
    });
    return { client, calls };
  };
it.each([401, 403])('refuses a wrong username or password with HTTP %i, without echoing either', async (status) => {
    const { client } = portalWith([json(status, { error: 'no' })]);
    const failure = await client.login('preproduction', 'portal.user', 'wrong-password').catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(PortalRefused);
    expect(failure).toMatchObject({ status, message: 'The Tax Portal refused this username or password' });
    expect(String(failure)).not.toContain('wrong-password');
  });
it.each([
    ['an empty token', json(200, { accessToken: '' })],
    ['no token field', json(200, { company: { name: 'X' } })],
    ['a token of the wrong shape', json(200, { accessToken: { value: 't' } })],
    ['a page instead of JSON', new Response('<html>sign in</html>', { status: 200 })],
    ['JSON null', new Response('null', { status: 200 })],
    ['an empty body', new Response('', { status: 200 })],
  ])('refuses a sign-in answered with %s', async (_label, answer) => {
    const { client } = portalWith([answer]);
    await expect(client.login('preproduction', 'u', 'p')).rejects.toMatchObject({
      status: 200,
      message: 'The Tax Portal answered the sign-in without a token',
    });
  });
it.each([
    [404, 'The Tax Portal has no such paper for this company'],
    [500, 'The Tax Portal answered HTTP 500'],
    [401, 'The Tax Portal answered HTTP 401'],
  ])('refuses a PDF answered HTTP %i', async (status, message) => {
    const { client } = portalWith([json(status, {})]);
    await expect(client.pdf('preproduction', 't', 'uuid-9')).rejects.toMatchObject({ status, message });
  });
it.each([
    ['an HTML page', new Response('<html>not a paper</html>', { status: 200 })],
    ['an empty body', new Response('', { status: 200 })],
    ['a truncated header', new Response('%PDF', { status: 200 })],
  ])('refuses %s in place of a PDF', async (_label, answer) => {
    const { client } = portalWith([answer]);
    await expect(client.pdf('preproduction', 't', 'uuid-1')).rejects.toMatchObject({
      status: 200,
      message: 'The Tax Portal answered with something that is not a PDF',
    });
  });
it('signs in, sending the password once in the body and no authorization header', async () => {
    const { client, calls } = portalWith([
      json(200, {
        accessToken: 'portal-token',
        expiresInSeconds: 1800,
        company: { name: 'Factory Foods SAE', taxRegistrationNumber: '123-456-789' },
      }),
    ]);
    const answer = await client.login('preproduction', 'portal.user', 'portal-password');
    expect(answer).toEqual({
      token: 'portal-token',
      expiresInSeconds: 1800,
      company: { name: 'Factory Foods SAE', taxRegistrationNumber: '123-456-789' },
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${LAN}/api/v1.0/portal/login`);
    expect(calls[0]?.method).toBe('POST');
    expect(calls[0]?.headers).toEqual({ accept: 'application/json', 'content-type': 'application/json' });
    expect(JSON.parse(calls[0]?.body ?? '{}')).toEqual({ username: 'portal.user', password: 'portal-password' });
  });
it('reads the production host from configuration alone', async () => {
    const { client, calls } = portalWith([json(200, { accessToken: 't' })]);
    await client.login('production', 'u', 'p');
    expect(calls[0]?.url).toBe(`${LAN_OTHER}/api/v1.0/portal/login`);
  });
it('defaults the expiry and nulls a missing or empty company', async () => {
    const bare = portalWith([json(200, { accessToken: 't' })]);
    await expect(bare.client.login('preproduction', 'u', 'p')).resolves.toEqual({
      token: 't',
      expiresInSeconds: 3600,
      company: { name: null, taxRegistrationNumber: null },
    });

    const odd = portalWith([
      json(200, {
        accessToken: 42,
        expiresInSeconds: '1800',
        company: { name: '', taxRegistrationNumber: 123456789 },
      }),
    ]);
    await expect(odd.client.login('preproduction', 'u', 'p')).resolves.toEqual({
      token: '42',
      expiresInSeconds: 3600,
      company: { name: null, taxRegistrationNumber: '123456789' },
    });
  });
it('names any other sign-in refusal by its status', async () => {
    const { client } = portalWith([new Response('down', { status: 503 })]);
    await expect(client.login('preproduction', 'u', 'p')).rejects.toMatchObject({
      status: 503,
      message: 'The Tax Portal answered HTTP 503 to the sign-in',
    });
  });
});
