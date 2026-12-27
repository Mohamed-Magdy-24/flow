import { describe, expect, it } from 'vitest';
import { EtaPortalClient, PortalRefused } from '../../../src/infrastructure/eta/portal-client.js';
import { scriptedFetch, LAN, LAN_OTHER, json } from './tax-portal-client-over-pinned.js';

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
it('never follows a redirect to a metadata address', async () => {
    const { client, calls } = portalWith([
      new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data/' } }),
      json(200, { accessToken: 'never' }),
    ]);
    await expect(client.login('preproduction', 'u', 'p')).rejects.toMatchObject({ status: 0 });
    expect(calls).toHaveLength(1);
  });
it('uses the published hosts under the public policy when no endpoint is configured', async () => {
    // No custom endpoints: the published ETA host is judged as a public
    // service. Resolution itself is seamed, so no test ever resolves the
    // real ETA hostname; only the dial was already seamed.
    const resolved: string[] = [];
    const { fetchImpl, calls } = scriptedFetch([json(200, { accessToken: 'portal-token' })]);
    const client = new EtaPortalClient({
      fetchImpl,
      resolveHost: async (host) => {
        resolved.push(host);
        return ['203.0.113.10'];
      },
    });
    await expect(client.login('preproduction', 'u', 'p')).resolves.toMatchObject({ token: 'portal-token' });
    expect(resolved).toEqual(['api.preprod.invoicing.eta.gov.eg']);
    expect(calls[0]?.url).toBe('https://api.preprod.invoicing.eta.gov.eg/api/v1.0/portal/login');
  });
it('refuses the published host when it would resolve inside the local network', async () => {
    // The public policy, proved without real DNS: a published host answering
    // with a LAN address is refused before the dial seam is ever reached.
    const { fetchImpl, calls } = scriptedFetch([json(200, { accessToken: 'never' })]);
    const client = new EtaPortalClient({ fetchImpl, resolveHost: async () => ['192.168.1.20'] });
    await expect(client.login('production', 'u', 'p')).rejects.toMatchObject({ status: 0 });
    expect(calls).toHaveLength(0);
  });
it('follows a same-origin redirect, turning the sign-in POST into a GET without its body', async () => {
    const { client, calls } = portalWith([
      new Response(null, { status: 302, headers: { location: '/api/v1.0/portal/login/' } }),
      json(200, { accessToken: 'portal-token' }),
    ]);
    await expect(client.login('preproduction', 'u', 'p')).resolves.toMatchObject({ token: 'portal-token' });
    expect(calls.map((c) => c.method)).toEqual(['POST', 'GET']);
    expect(calls[1]?.body).toBeUndefined();
    expect(calls[1]?.headers).toEqual({ accept: 'application/json' });
  });
});
