import { describe, expect, it } from 'vitest';
import { EtaApiClient, redactSecrets } from '../../../src/infrastructure/eta/eta-api-client.js';
import { scriptedFetch, LAN, LAN_OTHER, json } from './part_0.js';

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
it.each([
    ['an empty refusal body', new Response('', { status: 502 })],
    ['a refusal with unreadable error fields', json(502, { error: { code: 7, message: 9 } })],
  ])('names %s by status alone', async (_label, answer) => {
    const { client } = etaWith([token(), answer]);
    const result = await submit(client);
    expect(result).toMatchObject({ httpStatus: 502, submissionUuid: null, errorCode: null });
    expect(result.errorMessage).toBe('ETA answered HTTP 502 with no readable error');
  });
it('redacts every secret, every time, and ignores an empty one', () => {
    expect(redactSecrets('secret-1 and secret-1 and other', ['secret-1', 'other'])).toBe('*** and *** and ***');
    expect(redactSecrets('unchanged', [''])).toBe('unchanged');
    expect(redactSecrets('unchanged', [])).toBe('unchanged');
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
