import { describe, expect, it } from 'vitest';
import { ODataSourceService } from '../../../src/application/odata-source-service.js';
import { OutboundRefused } from '../../../src/shared/pinned-outbound.js';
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
const type2Challenge = (): string => {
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
const ntlmTypeOf = (seen: Seen): number => {
    const token = Buffer.from(String(seen.headers.authorization ?? '').replace(/^NTLM /, ''), 'base64');
    return token.length >= 12 ? token.readUInt32LE(8) : 0;
  };
it('defaults to GET without a body, and lower-cases the answer headers', async () => {
    const calls: { url: string; method: string; body: string | undefined }[] = [];
    const { callSource } = serviceWith({
      resolveHost: async () => ['203.0.113.10'],
      fetchImpl: (async (url: string, init: { method: string; body?: string }) => {
        calls.push({ url, method: init.method, body: init.body });
        return new Response('{"value":[]}', { status: 200, headers: { 'X-Receipt': 'abc' } });
      }) as typeof fetch,
    });
    const answer = await callSource('https://erp.example.com/OData/Invoices', { headers: { accept: 'application/json' } }, signal());
    expect(answer).toMatchObject({ status: 200, text: '{"value":[]}' });
    expect(answer.headers['x-receipt']).toBe('abc');
    expect(calls).toEqual([{ url: 'https://erp.example.com/OData/Invoices', method: 'GET', body: undefined }]);
  });
it('carries a POST body, and needs no resolver for an address literal', async () => {
    const calls: { method: string; body: string | undefined }[] = [];
    const { callSource } = serviceWith({
      fetchImpl: (async (_url: string, init: { method: string; body?: string }) => {
        calls.push({ method: init.method, body: init.body });
        return new Response('{}', { status: 201 });
      }) as typeof fetch,
    });
    const answer = await callSource(
      'http://192.168.1.20:7048/OData/Invoices',
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"No":"1"}' },
      signal(),
    );
    expect(answer.status).toBe(201);
    expect(calls).toEqual([{ method: 'POST', body: '{"No":"1"}' }]);
  });
it('dials the judged LAN address on the real transport, keeping the hostname', async () => {
    const { base, seen } = await listen((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"value":[]}');
    });
    const port = new URL(base).port;
    const { callSource } = serviceWith({ resolveHost: async () => ['127.0.0.1'] });
    const answer = await callSource(`http://nav.example.test:${port}/OData/Invoices`, { headers: {} }, signal());
    expect(answer.status).toBe(200);
    expect(seen[0]?.headers.host).toBe(`nav.example.test:${port}`);
  });
it('turns a policy refusal into a plain error the caller can record', async () => {
    let fetched = false;
    const { callSource } = serviceWith({
      resolveHost: async () => ['169.254.169.254'],
      fetchImpl: (async () => {
        fetched = true;
        return new Response('{}');
      }) as typeof fetch,
    });
    const failure = await callSource('https://erp.example.com/OData', { headers: {} }, signal()).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(OutboundRefused);
    expect((failure as Error).message).toContain('no source may point at');
    expect(fetched).toBe(false);
  });
it('rethrows a transport failure untouched', async () => {
    const boom = new Error('connect ETIMEDOUT');
    const { callSource } = serviceWith({
      resolveHost: async () => ['203.0.113.10'],
      fetchImpl: (async () => {
        throw boom;
      }) as typeof fetch,
    });
    await expect(callSource('https://erp.example.com/OData', { headers: {} }, signal())).rejects.toBe(boom);
  });
it('returns a 401 without an NTLM challenge as the real answer, after one negotiate', async () => {
    const { base, seen } = await listen((_req, res) => {
      res.writeHead(401, { 'www-authenticate': 'Basic realm="NAV"' });
      res.end('sign in');
    });
    const { callSource } = serviceWith({});
    const answer = await callSource(`${base}/OData/Invoices`, { headers: {} }, signal(), ntlmSource);
    expect(answer).toMatchObject({ status: 401, text: 'sign in' });
    expect(seen).toHaveLength(1);
    expect(ntlmTypeOf(seen[0] as Seen)).toBe(1);
  });
it('authenticates on the same connection, carrying the body both times', async () => {
    const { base, seen } = await listen((req, res) => {
      if (ntlmTypeOf(req) === 1) {
        res.writeHead(401, { 'www-authenticate': `NTLM ${type2Challenge()}` });
        res.end();
        return;
      }
      res.writeHead(201, { 'set-cookie': ['a=1', 'b=2'] });
      res.end('{"No":"1"}');
    });
    const { callSource } = serviceWith({});
    const answer = await callSource(
      `${base}/OData/Invoices`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"No":"1"}' },
      signal(),
      ntlmSource,
    );
    expect(answer).toMatchObject({ status: 201, text: '{"No":"1"}' });
    expect(answer.headers['set-cookie']).toBe('a=1, b=2');
    expect(seen.map(ntlmTypeOf)).toEqual([1, 3]);
    expect(seen.map((s) => s.body)).toEqual(['{"No":"1"}', '{"No":"1"}']);
  });
it('continues a redirect after the NTLM exchange as a plain request without the credential', async () => {
    const { base, seen } = await listen((req, res) => {
      if (req.url === '/OData/Invoices') {
        res.writeHead(302, { location: '/OData/Landed' });
        res.end();
        return;
      }
      res.writeHead(200);
      res.end('landed');
    });
    const { callSource } = serviceWith({});
    const answer = await callSource(`${base}/OData/Invoices`, { headers: { accept: 'application/json' } }, signal(), { ...ntlmSource, service_url: `${base}/OData` });
    expect(answer).toMatchObject({ status: 200, text: 'landed' });
    expect(seen).toHaveLength(2);
    expect(ntlmTypeOf(seen[0] as Seen)).toBe(1);
    expect(seen[1]?.headers.authorization).toBeUndefined();
    expect(seen[1]?.headers.accept).toBe('application/json');
  });
});
