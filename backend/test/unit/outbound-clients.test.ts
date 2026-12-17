import { describe, expect, it } from 'vitest';
import { EtaApiClient, redactSecrets } from '../../src/infrastructure/eta/eta-api-client.js';
import { EtaPortalClient, PortalRefused } from '../../src/infrastructure/eta/portal-client.js';
import { HttpSigningBridge, SIGNING_BRIDGE_CONTRACT } from '../../src/infrastructure/eta/signing-bridge-client.js';
import { SigningBridgeError } from '../../src/application/eta-ports.js';

/**
 * The three fixed-service clients (ETA API, Tax Portal, signing bridge) now
 * leave through the pinned outbound transport. These tests drive them through
 * the fetch seam with IP-literal custom endpoints, so the address is judged
 * (LAN policy for a custom endpoint) and redirects are re-judged, while no
 * socket is dialled and no name is resolved. The refusal and malformed-answer
 * branches are the point: each client must turn them into its own named
 * failure, never into a success-shaped value, and never leak its secret.
 */

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

/** A fetch seam answering from a script of real Responses (or thrown values). */
function scriptedFetch(script: readonly (Response | Error | string)[]): { fetchImpl: typeof fetch; calls: RecordedCall[] } {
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

const json = (status: number, body: unknown, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

const LAN = 'http://127.0.0.1:9';
const LAN_OTHER = 'http://127.0.0.1:10';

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

  it.each([401, 403])('refuses a wrong username or password with HTTP %i, without echoing either', async (status) => {
    const { client } = portalWith([json(status, { error: 'no' })]);
    const failure = await client.login('preproduction', 'portal.user', 'wrong-password').catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(PortalRefused);
    expect(failure).toMatchObject({ status, message: 'The Tax Portal refused this username or password' });
    expect(String(failure)).not.toContain('wrong-password');
  });

  it('names any other sign-in refusal by its status', async () => {
    const { client } = portalWith([new Response('down', { status: 503 })]);
    await expect(client.login('preproduction', 'u', 'p')).rejects.toMatchObject({
      status: 503,
      message: 'The Tax Portal answered HTTP 503 to the sign-in',
    });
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

  it('lists papers with every search filter, mapping odd field shapes to null', async () => {
    const { client, calls } = portalWith([
      json(200, {
        total: 4,
        items: [
          {
            uuid: 'uuid-1',
            internalId: 'PR-1',
            type: 'I',
            status: 'Valid',
            issueDate: '2026-12-01',
            receiverName: 'Buyer Two',
            totalAmount: 1250.5,
            currency: 'EGP',
          },
          { uuid: 'uuid-2', internalId: '', totalAmount: null },
          { internalId: 'no uuid, dropped' },
          'not an object',
          null,
        ],
      }),
    ]);
    const answer = await client.documents('preproduction', 'portal-token', {
      q: 'Buyer Two',
      type: 'I',
      from: '2026-12-01',
      to: '2026-12-31',
      page: 2,
      pageSize: 25,
    });
    expect(answer.total).toBe(4);
    expect(answer.items).toEqual([
      {
        uuid: 'uuid-1',
        internalId: 'PR-1',
        type: 'I',
        status: 'Valid',
        issueDate: '2026-12-01',
        receiverName: 'Buyer Two',
        totalAmount: '1250.5',
        currency: 'EGP',
      },
      {
        uuid: 'uuid-2',
        internalId: null,
        type: null,
        status: null,
        issueDate: null,
        receiverName: null,
        totalAmount: null,
        currency: null,
      },
    ]);
    const url = new URL(calls[0]?.url ?? '');
    expect(url.pathname).toBe('/api/v1.0/portal/documents');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      page: '2',
      pageSize: '25',
      q: 'Buyer Two',
      type: 'I',
      from: '2026-12-01',
      to: '2026-12-31',
    });
    expect(calls[0]?.headers).toEqual({ accept: 'application/json', authorization: 'Bearer portal-token' });
    expect(calls[0]?.body).toBeUndefined();
  });

  it('sends no empty filters, and counts the items when the portal gives no total', async () => {
    const { client, calls } = portalWith([json(200, { items: [{ uuid: 'uuid-1' }], total: 'many' })]);
    const answer = await client.documents('preproduction', 't', { page: 1, pageSize: 10 });
    expect(answer).toMatchObject({ total: 1 });
    expect(new URL(calls[0]?.url ?? '').search).toBe('?page=1&pageSize=10');

    const shapeless = portalWith([json(200, { items: 'not a list' })]);
    await expect(shapeless.client.documents('preproduction', 't', { page: 1, pageSize: 10 })).resolves.toEqual({
      items: [],
      total: 0,
    });

    const unreadable = portalWith([new Response('<html>papers</html>', { status: 200 })]);
    await expect(unreadable.client.documents('preproduction', 't', { page: 1, pageSize: 10 })).resolves.toEqual({
      items: [],
      total: 0,
    });
  });

  it('says the sign-in expired on 401 and names the status otherwise', async () => {
    const expired = portalWith([json(401, {})]);
    await expect(expired.client.documents('preproduction', 't', { page: 1, pageSize: 10 })).rejects.toMatchObject({
      status: 401,
      message: 'The Tax Portal sign-in has expired',
    });
    const down = portalWith([json(500, {})]);
    await expect(down.client.documents('preproduction', 't', { page: 1, pageSize: 10 })).rejects.toMatchObject({
      status: 500,
      message: 'The Tax Portal answered HTTP 500',
    });
  });

  it('returns the paper PDF byte for byte, encoding the uuid into the path', async () => {
    const bytes = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.from([0x00, 0xff, 0xfe])]);
    const { client, calls } = portalWith([new Response(bytes, { status: 200, headers: { 'content-type': 'application/pdf' } })]);
    await expect(client.pdf('preproduction', 'portal-token', 'uuid/1 ?')).resolves.toEqual(bytes);
    expect(calls[0]?.url).toBe(`${LAN}/api/v1.0/portal/documents/uuid%2F1%20%3F/pdf`);
    expect(calls[0]?.headers.authorization).toBe('Bearer portal-token');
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

  it('reports an unreachable portal as status 0, whatever the transport said', async () => {
    const thrown = portalWith([new Error('connect ECONNREFUSED 127.0.0.1:9')]);
    await expect(thrown.client.login('preproduction', 'u', 'p')).rejects.toMatchObject({
      status: 0,
      message: 'The Tax Portal could not be reached',
    });
    const thrownText = portalWith(['socket hang up']);
    await expect(thrownText.client.documents('preproduction', 't', { page: 1, pageSize: 10 })).rejects.toMatchObject({ status: 0 });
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

describe('the ETA API client over pinned outbound', () => {
  const etaWith = (script: readonly (Response | Error | string)[]) => {
    const { fetchImpl, calls } = scriptedFetch(script);
    const endpoints = {
      preproduction: { identityBaseUrl: LAN, apiBaseUrl: LAN },
      production: { identityBaseUrl: LAN_OTHER, apiBaseUrl: LAN_OTHER },
    };
    return { client: new EtaApiClient({ endpoints, fetchImpl, timeoutMs: 5_000 }), calls };
  };
  const token = (body: Record<string, unknown> = {}) =>
    json(200, { access_token: 'token-from-eta', expires_in: 3600, ...body });
  const accepted = (body: Record<string, unknown> = {}) =>
    json(202, { submissionUUID: 'SUB123', acceptedDocuments: [], rejectedDocuments: [], ...body });
  const submit = (client: EtaApiClient, clientId = 'client-1') =>
    client.submit({ environment: 'preproduction', clientId, clientSecret: 'secret-1', documents: [{ internalID: 'PR-1' }] });

  it('redacts every secret, every time, and ignores an empty one', () => {
    expect(redactSecrets('secret-1 and secret-1 and other', ['secret-1', 'other'])).toBe('*** and *** and ***');
    expect(redactSecrets('unchanged', [''])).toBe('unchanged');
    expect(redactSecrets('unchanged', [])).toBe('unchanged');
  });

  it.each([
    ['no access_token field', json(200, { expires_in: 3600 })],
    ['a numeric access_token', json(200, { access_token: 42 })],
    ['an empty body', new Response('', { status: 200 })],
    ['a page instead of JSON', new Response('<html>identity</html>', { status: 200 })],
  ])('refuses a sign-in answered with %s', async (_label, answer) => {
    const { client } = etaWith([answer]);
    await expect(submit(client)).rejects.toThrow('ETA answered the sign-in without an access token');
  });

  it.each([
    ['an empty refusal body', new Response('', { status: 401 }), 'ETA refused the sign-in with HTTP 401'],
    ['a refusal with unreadable error fields', json(401, { error: { code: 7, message: 9 } }), 'ETA refused the sign-in with HTTP 401'],
    ['a refusal naming its code', json(403, { error: { code: 'invalid_client' } }), 'ETA refused the sign-in with HTTP 403 (invalid_client)'],
  ])('reports %s without the secret', async (_label, answer, message) => {
    const { client } = etaWith([answer]);
    const failure = await submit(client).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toBe(message);
    expect((failure as Error).message).not.toContain('secret-1');
  });

  it('caches the token when ETA omits or garbles expires_in, and renews inside the early window', async () => {
    const omitted = etaWith([token({ expires_in: undefined }), accepted(), accepted()]);
    await submit(omitted.client);
    await submit(omitted.client);
    expect(omitted.calls.filter((c) => c.url.endsWith('/connect/token'))).toHaveLength(1);

    const garbled = etaWith([token({ expires_in: '3600' }), accepted(), accepted()]);
    await submit(garbled.client);
    await submit(garbled.client);
    expect(garbled.calls.filter((c) => c.url.endsWith('/connect/token'))).toHaveLength(1);

    // Thirty seconds of life is inside the sixty-second early-renewal window:
    // the next submission must sign in again rather than carry a dying token.
    const short = etaWith([token({ expires_in: 30 }), accepted(), token({ expires_in: 30 }), accepted()]);
    await submit(short.client);
    await submit(short.client);
    expect(short.calls.filter((c) => c.url.endsWith('/connect/token'))).toHaveLength(2);
  });

  it('keeps one cached token per client and environment', async () => {
    const { client, calls } = etaWith([token(), accepted(), token(), accepted(), token(), accepted()]);
    await submit(client, 'client-1');
    await submit(client, 'client-2');
    await client.submit({ environment: 'production', clientId: 'client-1', clientSecret: 'secret-1', documents: [{}] });
    expect(calls.filter((c) => c.url.endsWith('/connect/token'))).toHaveLength(3);
    expect(calls.at(-1)?.url).toBe(`${LAN_OTHER}/api/v1/documentsubmissions`);
  });

  it('maps accepted and rejected documents, dropping shapes it cannot name', async () => {
    const { client } = etaWith([
      token(),
      accepted({
        acceptedDocuments: [
          { internalId: 'PR-1', uuid: 'UUID1', longId: 'LONG1' },
          { internalId: 'PR-2', uuid: 'UUID2', longId: 99 },
          { internalId: '', uuid: 'UUID3' },
          { internalId: 'PR-4' },
          { uuid: 'UUID5' },
        ],
        rejectedDocuments: [
          { internalId: 'PR-6', error: { code: 'InvalidDocument', message: 'bad total, secret-1' } },
          { internalId: 'PR-7' },
          { internalId: 8, error: { code: 9, message: 10 } },
        ],
      }),
    ]);
    const result = await submit(client);
    expect(result.accepted).toEqual([
      { internalId: 'PR-1', uuid: 'UUID1', longId: 'LONG1' },
      { internalId: 'PR-2', uuid: 'UUID2', longId: '' },
    ]);
    expect(result.rejected).toEqual([
      { internalId: 'PR-6', code: 'InvalidDocument', message: 'bad total, ***' },
      { internalId: 'PR-7', code: null, message: null },
      { internalId: '', code: null, message: null },
    ]);
    expect(result.errorCode).toBeNull();
    expect(result.errorMessage).toBeNull();
    expect(result.correlationId).toBeNull();
  });

  it('treats a numeric submissionUUID as unreadable, even beside a readable error', async () => {
    const { client } = etaWith([
      token(),
      json(200, { submissionUUID: 123, error: { code: 'Odd', message: 'secret-1' } }),
    ]);
    const result = await submit(client);
    expect(result.submissionUuid).toBeNull();
    expect(result.errorCode).toBe('unreadable-response');
    expect(result.errorMessage).toContain('no submission');
    expect(result.errorMessage).not.toContain('secret-1');
  });

  it.each([
    ['an empty refusal body', new Response('', { status: 502 })],
    ['a refusal with unreadable error fields', json(502, { error: { code: 7, message: 9 } })],
  ])('names %s by status alone', async (_label, answer) => {
    const { client } = etaWith([token(), answer]);
    const result = await submit(client);
    expect(result).toMatchObject({ httpStatus: 502, submissionUuid: null, errorCode: null });
    expect(result.errorMessage).toBe('ETA answered HTTP 502 with no readable error');
  });

  it('scrubs the secret out of a transport failure, and names a non-Error failure plainly', async () => {
    const leaking = etaWith([new Error('dial failed for secret-1')]);
    await expect(submit(leaking.client)).rejects.toThrow('dial failed for ***');

    const shapeless = etaWith(['socket hang up']);
    await expect(submit(shapeless.client)).rejects.toThrow('the request failed');

    const onSubmit = etaWith([token(), new Error('reset while sending secret-1')]);
    await expect(submit(onSubmit.client)).rejects.toThrow('reset while sending ***');
  });

  it('drops the Basic credential when the identity service redirects across origins', async () => {
    const { client, calls } = etaWith([
      new Response(null, { status: 302, headers: { location: `${LAN_OTHER}/connect/token` } }),
      token(),
      accepted(),
    ]);
    await expect(submit(client)).resolves.toMatchObject({ submissionUuid: 'SUB123' });
    expect(calls[0]?.headers.authorization).toMatch(/^Basic /);
    expect(calls[1]?.url).toBe(`${LAN_OTHER}/connect/token`);
    expect(calls[1]?.headers.authorization).toBeUndefined();
    expect(calls[1]?.method).toBe('GET');
    expect(calls[1]?.body).toBeUndefined();
  });

  it('never follows a redirect to a metadata address, and scrubs the refusal', async () => {
    const { client, calls } = etaWith([
      new Response(null, { status: 307, headers: { location: 'http://169.254.169.254/latest/meta-data/' } }),
      token(),
    ]);
    await expect(submit(client)).rejects.toThrow(/metadata/);
    expect(calls).toHaveLength(1);
  });
});

describe('the signing bridge over pinned outbound', () => {
  const REQUEST = {
    internalUuid: '6f6b0d2e-6f0a-4d38-9f0f-0e9b0b6d1a11',
    canonicalHash: 'a'.repeat(64),
    document: '{"documentType":"I","internalID":"PR-1"}',
    environment: 'preproduction' as const,
  };
  const bridgeWith = (script: readonly (Response | Error | string)[], url: string | null = LAN, tokenValue: string | null = 'bridge-token') => {
    const { fetchImpl, calls } = scriptedFetch(script);
    return { bridge: new HttpSigningBridge({ url, token: tokenValue, fetchImpl, timeoutMs: 5_000 }), calls };
  };
  const signed = (body: Record<string, unknown> = {}) =>
    json(200, { contract: SIGNING_BRIDGE_CONTRACT, signature: 'MIIBAQ==', ...body });

  it.each([
    [null, null, false],
    [LAN, null, false],
    [null, 'bridge-token', false],
    ['', 'bridge-token', false],
    ['   ', 'bridge-token', false],
    [LAN, '', false],
    [LAN, '   ', false],
    [LAN, 'bridge-token', true],
  ])('is configured only with both an address and a token (%s, %s)', (url, tokenValue, configured) => {
    expect(new HttpSigningBridge({ url, token: tokenValue }).configured).toBe(configured);
  });

  it('trims the address and token, and posts to /sign under the LAN policy', async () => {
    const { bridge, calls } = bridgeWith([signed()], `  ${LAN}///  `, '  bridge-token  ');
    await expect(bridge.sign(REQUEST)).resolves.toEqual({ signature: 'MIIBAQ==' });
    expect(calls[0]?.url).toBe(`${LAN}/sign`);
    expect(calls[0]?.headers.authorization).toBe('Bearer bridge-token');
    expect(JSON.parse(calls[0]?.body ?? '{}')).toEqual({
      contract: SIGNING_BRIDGE_CONTRACT,
      internalUuid: REQUEST.internalUuid,
      canonicalHash: REQUEST.canonicalHash,
      environment: 'preproduction',
      document: REQUEST.document,
    });
  });

  it.each([
    ['no thumbprint', signed()],
    ['an empty thumbprint', signed({ certificateThumbprint: '' })],
    ['a numeric thumbprint', signed({ certificateThumbprint: 42 })],
  ])('omits %s from the result rather than inventing one', async (_label, answer) => {
    const { bridge } = bridgeWith([answer]);
    const result = await bridge.sign(REQUEST);
    expect(result).toEqual({ signature: 'MIIBAQ==' });
    expect('certificateThumbprint' in result).toBe(false);
  });

  it('strips wrapping whitespace from the signature', async () => {
    const { bridge } = bridgeWith([signed({ signature: '  MIIB\n\tAQ==  ' })]);
    await expect(bridge.sign(REQUEST)).resolves.toEqual({ signature: 'MIIBAQ==' });
  });

  it.each([
    ['a missing contract', json(200, { signature: 'AAAA' }), /contract none/],
    ['a null contract', json(200, { contract: null, signature: 'AAAA' }), /contract none/],
    ['a numeric contract', json(200, { contract: 7, signature: 'AAAA' }), /contract 7/],
    ['a JSON string body', new Response('"signed"', { status: 200 }), /contract none/],
  ])('refuses %s', async (_label, answer, message) => {
    const { bridge } = bridgeWith([answer]);
    await expect(bridge.sign(REQUEST)).rejects.toThrow(message);
  });

  it.each([
    ['a whitespace-only signature', signed({ signature: '  \n ' })],
    ['a numeric signature', signed({ signature: 42 })],
    ['no signature field', json(200, { contract: SIGNING_BRIDGE_CONTRACT })],
  ])('refuses %s', async (_label, answer) => {
    const { bridge } = bridgeWith([answer]);
    await expect(bridge.sign(REQUEST)).rejects.toThrow(/without a signature/);
  });

  it('refuses a non-JSON answer by name', async () => {
    const { bridge } = bridgeWith([new Response('<html>bridge</html>', { status: 200 })]);
    await expect(bridge.sign(REQUEST)).rejects.toThrow('the bridge answered with something that is not JSON');
  });

  it('names a refusal by status, with its body only when it sent one, truncated', async () => {
    const empty = bridgeWith([new Response('', { status: 500 })]);
    await expect(empty.bridge.sign(REQUEST)).rejects.toThrow('the bridge answered HTTP 500');

    const long = bridgeWith([new Response('x'.repeat(400), { status: 502 })]);
    const failure = await long.bridge.sign(REQUEST).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(SigningBridgeError);
    expect((failure as Error).message).toBe(`the bridge answered HTTP 502: ${'x'.repeat(300)}`);
  });

  it('scrubs the token out of a transport failure and names a shapeless one plainly', async () => {
    const leaking = bridgeWith([new Error('dial failed with bridge-token')]);
    const failure = await leaking.bridge.sign(REQUEST).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(SigningBridgeError);
    expect((failure as Error).message).toBe('dial failed with ***');

    const shapeless = bridgeWith(['socket hang up']);
    await expect(shapeless.bridge.sign(REQUEST)).rejects.toThrow('the bridge did not answer');
  });

  it('never follows a redirect to a metadata address', async () => {
    const { bridge, calls } = bridgeWith([
      new Response(null, { status: 307, headers: { location: 'http://169.254.169.254/latest/meta-data/' } }),
      signed(),
    ]);
    await expect(bridge.sign(REQUEST)).rejects.toThrow(/metadata/);
    expect(calls).toHaveLength(1);
  });

  it('keeps method, body and credential across a same-origin 307', async () => {
    const { bridge, calls } = bridgeWith([
      new Response(null, { status: 307, headers: { location: '/sign/' } }),
      signed(),
    ]);
    await expect(bridge.sign(REQUEST)).resolves.toEqual({ signature: 'MIIBAQ==' });
    expect(calls.map((c) => c.url)).toEqual([`${LAN}/sign`, `${LAN}/sign/`]);
    expect(calls[1]?.method).toBe('POST');
    expect(calls[1]?.headers.authorization).toBe('Bearer bridge-token');
    expect(calls[1]?.body).toBe(calls[0]?.body);
  });

  it('drops the credential when a redirect crosses origins', async () => {
    const { bridge, calls } = bridgeWith([
      new Response(null, { status: 307, headers: { location: `${LAN_OTHER}/sign` } }),
      signed(),
    ]);
    await expect(bridge.sign(REQUEST)).resolves.toEqual({ signature: 'MIIBAQ==' });
    expect(calls[1]?.headers.authorization).toBeUndefined();
  });
});
