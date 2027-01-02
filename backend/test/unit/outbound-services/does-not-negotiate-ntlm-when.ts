import { describe, expect, it } from 'vitest';
import { ODataSourceService, sourceInput } from '../../../src/application/odata-source-service.js';
import { listen } from './integration-endpoint-address-judge.js';
import { approvingGate } from '../../fixtures/approved-destination.js';
import type { Seen } from './integration-endpoint-address-judge.js';

describe('an OData source call over pinned outbound', () => {
type CallSource = (
    url: string,
    init: { method?: string; headers: Record<string, string>; body?: string },
    signal: AbortSignal,
    source?: Record<string, unknown>,
  ) => Promise<{ status: number; headers: Record<string, string>; text: string }>;
const serviceWith = (net: { resolveHost?: (h: string) => Promise<readonly string[]>; fetchImpl?: typeof fetch }) => {
    const service = new ODataSourceService(
      {} as never,
      {} as never,
      { available: true, open: (cipher: string | null) => (cipher ? 'the-secret' : null), seal: () => 'sealed' } as never,
      {} as never,
      { ...net, destinations: approvingGate },
    );
    const callSource = (service as unknown as { callSource: CallSource }).callSource.bind(service);
    const headersFor = (
      service as unknown as { headersFor: (source: Record<string, unknown>) => Record<string, string> }
    ).headersFor.bind(service);
    return { service, callSource, headersFor };
  };
const signal = () => new AbortController().signal;
const _type2Challenge = (): string => {
    const targetInfo = Buffer.concat([
      Buffer.from([2, 0, 12, 0]),
      Buffer.from('FACTORY', 'utf16le').subarray(0, 12),
      Buffer.from([0, 0, 0, 0]),
    ]);
    const type2 = Buffer.alloc(48 + targetInfo.length);
    Buffer.from('NTLMSSP\0', 'latin1').copy(type2, 0);
    type2.writeUInt32LE(2, 8);
    type2.writeUInt32LE(0x00800205, 20);
    Buffer.from('0123456789abcdef', 'hex').copy(type2, 24);
    type2.writeUInt16LE(targetInfo.length, 40);
    type2.writeUInt16LE(targetInfo.length, 42);
    type2.writeUInt32LE(48, 44);
    targetInfo.copy(type2, 48);
    return type2.toString('base64');
  };
const ntlmSource = { auth_mode: 'ntlm', auth_username: 'nav.user', auth_domain: 'FACTORY', secret_cipher: 'sealed' };
const _ntlmTypeOf = (seen: Seen): number => {
    const token = Buffer.from(String(seen.headers.authorization ?? '').replace(/^NTLM /, ''), 'base64');
    return token.length >= 12 ? token.readUInt32LE(8) : 0;
  };
it('does not negotiate NTLM when a fetch seam or an authorization header is already present', async () => {
    const seamCalls: Record<string, string>[] = [];
    const seamed = serviceWith({
      resolveHost: async () => ['203.0.113.10'],
      fetchImpl: (async (_url: string, init: { headers: Record<string, string> }) => {
        seamCalls.push(init.headers);
        return new Response('{}', { status: 200 });
      }) as typeof fetch,
    });
    await seamed.callSource('https://erp.example.com/OData', { headers: {} }, signal(), ntlmSource);
    expect(seamCalls).toEqual([{}]);

    const { base, seen } = await listen((_req, res) => {
      res.writeHead(200);
      res.end('{}');
    });
    const plain = serviceWith({});
    await plain.callSource(`${base}/OData`, { headers: { authorization: 'Bearer already' } }, signal(), ntlmSource);
    expect(seen).toHaveLength(1);
    expect(seen[0]?.headers.authorization).toBe('Bearer already');
  });
it('does not negotiate NTLM without a sealed secret', async () => {
    const { base, seen } = await listen((_req, res) => {
      res.writeHead(401);
      res.end('who are you');
    });
    const { callSource } = serviceWith({});
    const answer = await callSource(`${base}/OData`, { headers: {} }, signal(), { ...ntlmSource, secret_cipher: null });
    expect(answer.status).toBe(401);
    expect(seen[0]?.headers.authorization).toBeUndefined();
  });
it('fails an https NTLM call pinned to a plain-http endpoint', async () => {
    const { base } = await listen((_req, res) => res.end('{}'));
    const { callSource } = serviceWith({});
    await expect(callSource(base.replace('http:', 'https:') + '/OData', { headers: {} }, signal(), ntlmSource)).rejects.toThrow();
  });
it('builds the credential header from the auth mode, dropping any configured authorization', () => {
    const { headersFor } = serviceWith({});
    const base = { headers: { Authorization: 'Bearer stale', 'x-tenant': 'factory' }, secret_cipher: 'sealed' };
    expect(headersFor({ ...base, auth_mode: 'bearer' })).toEqual({
      accept: 'application/json',
      'x-tenant': 'factory',
      authorization: 'Bearer the-secret',
    });
    expect(headersFor({ ...base, auth_mode: 'basic', auth_username: 'nav.user' }).authorization).toBe(
      `Basic ${Buffer.from('nav.user:the-secret', 'utf8').toString('base64')}`,
    );
    expect(headersFor({ ...base, auth_mode: 'ntlm', auth_username: 'nav.user' }).authorization).toBeUndefined();
    expect(headersFor({ ...base, auth_mode: 'none' }).authorization).toBeUndefined();
    // A source saved before auth modes existed: a sealed secret means bearer.
    expect(headersFor({ ...base }).authorization).toBe('Bearer the-secret');
    expect(headersFor({ headers: null, secret_cipher: null })).toEqual({ accept: 'application/json' });
    expect(headersFor({ auth_mode: 'bearer', secret_cipher: null }).authorization).toBeUndefined();
    expect(headersFor({ auth_mode: 'basic', auth_username: 'nav.user', secret_cipher: null }).authorization).toBeUndefined();
    expect(headersFor({ auth_mode: 'something-else', secret_cipher: null }).authorization).toBeUndefined();
  });
it('judges a saved source again at the service boundary, before any database work', async () => {
    const service = new ODataSourceService(
      {} as never,
      {} as never,
      { available: false, open: () => null, seal: () => 'sealed' } as never,
      { assertOwnerOf: async () => ({ siteId: null }) } as never,
      { destinations: approvingGate },
    );
    const add = (input: Record<string, unknown>) =>
      // A principal with no rules: the boundary judges the address before it ever
      // asks who the caller is, so the refusal names the address, not a capability.
      service.add({ id: 'user-1', rules: [] } as never, 'integration-1', input as never);
    const base = { kind: 'odata', name: 'NAV', entitySet: 'Purchase_Invoice', top: 10, keyField: 'id', headers: {} };

    // A caller that skipped the input schema still cannot save a metadata address.
    await expect(add({ ...base, serviceUrl: 'http://169.254.169.254/' })).rejects.toMatchObject({
      fields: { serviceUrl: 'blocked' },
    });
    // A password over plain http to a public address is refused; on the LAN it is
    // warned about instead, so the refusal that lands is the missing secret key.
    await expect(
      add({ ...base, serviceUrl: 'http://erp.example.com/OData', authMode: 'basic', authUsername: 'nav.user', secret: 'key' }),
    ).rejects.toMatchObject({ fields: { serviceUrl: 'insecure_auth' } });
    await expect(
      add({ ...base, serviceUrl: 'http://nav:7048/OData', authMode: 'ntlm', authUsername: 'nav.user', secret: 'pw' }),
    ).rejects.toMatchObject({ fields: { secret: 'no_key' } });
    await expect(
      add({ ...base, serviceUrl: 'https://erp.example.com/OData', authMode: 'basic', authUsername: 'nav.user', secret: 'key' }),
    ).rejects.toMatchObject({ fields: { secret: 'no_key' } });
    // No auth mode named: a secret alone means bearer, and still needs the key.
    await expect(add({ ...base, serviceUrl: 'https://erp.example.com/OData', secret: 'token' })).rejects.toMatchObject({
      fields: { secret: 'no_key' },
    });
  });
it('judges the source input schema: address, username and secret together', () => {
    const base = { name: 'NAV', entitySet: 'Purchase_Invoice', serviceUrl: 'http://nav:7048/OData' };
    expect(sourceInput.safeParse({ ...base, authMode: 'none' }).success).toBe(true);
    expect(sourceInput.safeParse({ ...base, authMode: 'bearer', secret: 'token' }).success).toBe(true);
    expect(sourceInput.safeParse({ ...base, authMode: 'basic', authUsername: 'nav.user', secret: 'key' }).success).toBe(true);
    expect(sourceInput.safeParse({ ...base, authMode: 'ntlm', authUsername: 'nav.user', secret: 'pw' }).success).toBe(true);

    const noUsername = sourceInput.safeParse({ ...base, authMode: 'basic', secret: 'key' });
    expect(noUsername.success).toBe(false);
    if (!noUsername.success) expect(noUsername.error.issues[0]?.path).toEqual(['authUsername']);

    const noSecret = sourceInput.safeParse({ ...base, authMode: 'ntlm', authUsername: 'nav.user' });
    expect(noSecret.success).toBe(false);
    if (!noSecret.success) expect(noSecret.error.issues[0]?.path).toEqual(['secret']);

    expect(sourceInput.safeParse({ ...base, serviceUrl: 'http://169.254.169.254/' }).success).toBe(false);
    expect(sourceInput.safeParse({ ...base, serviceUrl: 'http://user:secret@nav:7048/OData' }).success).toBe(false);
    expect(sourceInput.safeParse({ ...base, serviceUrl: 'ftp://nav/OData' }).success).toBe(false);
  });
});
