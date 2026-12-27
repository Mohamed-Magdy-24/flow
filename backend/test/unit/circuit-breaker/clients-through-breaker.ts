import { createServer } from 'node:http';
import { describe, expect, it } from 'vitest';
import { EtaApiClient } from '../../../src/infrastructure/eta/eta-api-client.js';
import { ODataSourceService } from '../../../src/application/odata-source-service.js';
import { approvingGate } from '../../fixtures/approved-destination.js';

describe('the ETA client through the breaker', () => {
  it('stops calling ETA after repeated transport failures and says the call was not sent', async () => {
    let calls = 0;
    const client = new EtaApiClient({
      circuitBreaker: { failureThreshold: 2, cooldownMs: 60_000 },
      // Resolution is seamed: the published ETA host is judged under the
      // public policy, but no test ever resolves the real hostname.
      resolveHost: async () => ['203.0.113.10'],
      fetchImpl: (() => {
        calls += 1;
        return Promise.reject(new Error('fetch failed'));
      }) as typeof fetch,
    });
    const submit = () =>
      client.submit({ environment: 'preproduction', clientId: 'id', clientSecret: 'secret', documents: [{}] });
    await expect(submit()).rejects.toThrow('fetch failed');
    await expect(submit()).rejects.toThrow('fetch failed');
    await expect(submit()).rejects.toThrow('ETA is not answering, so this call was not sent');
    expect(calls).toBe(2);
  });
});

describe('the OData source service through the breaker', () => {
  it('fails fast against a dead source origin without another network call', async () => {
    let calls = 0;
    const service = new ODataSourceService(
      undefined as never,
      undefined as never,
      undefined as never,
      undefined as never,
      {
        resolveHost: () => Promise.resolve(['203.0.113.10']),
        fetchImpl: (() => {
          calls += 1;
          return Promise.reject(new Error('connect ETIMEDOUT'));
        }) as typeof fetch,
        circuitBreaker: { failureThreshold: 2, cooldownMs: 60_000 },
        destinations: approvingGate,
      },
    );
    const callSource = (
      service as unknown as {
        callSource: (url: string, init: { headers: Record<string, string> }, signal: AbortSignal) => Promise<Response>;
      }
    ).callSource.bind(service);
    const call = () => callSource('https://nav.example.com/odata/Items', { headers: {} }, new AbortController().signal);
    await expect(call()).rejects.toThrow('ETIMEDOUT');
    await expect(call()).rejects.toThrow('ETIMEDOUT');
    await expect(call()).rejects.toThrow('The OData source is not answering, so this call was not sent');
    expect(calls).toBe(2);
  });
});

describe('the OData NTLM raw-http transport through the breaker', () => {
  it('counts only the final answer, never the 401 challenge, and fails fast once open', async () => {
    // A type-2 challenge the client can parse, as in ntlm.test.ts.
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

    let hits = 0;
    const server = createServer((req, res) => {
      hits += 1;
      const token = Buffer.from(String(req.headers.authorization ?? '').replace(/^NTLM /, ''), 'base64');
      if (token.length >= 12 && token.readUInt32LE(8) === 1) {
        res.writeHead(401, { 'www-authenticate': `NTLM ${type2.toString('base64')}` });
        res.end();
      } else {
        res.writeHead(503);
        res.end('NAV is down');
      }
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const address = server.address() as { port: number };
      const service = new ODataSourceService(
        undefined as never,
        undefined as never,
        { open: () => 'nav-password' } as never,
        undefined as never,
        { circuitBreaker: { failureThreshold: 2, cooldownMs: 60_000 }, destinations: approvingGate },
      );
      const callSource = (
        service as unknown as {
          callSource: (
            url: string,
            init: { headers: Record<string, string> },
            signal: AbortSignal,
            source: Record<string, unknown>,
          ) => Promise<{ status: number }>;
        }
      ).callSource.bind(service);
      const source = { auth_mode: 'ntlm', auth_username: 'nav.user', auth_domain: 'FACTORY', secret_cipher: 'sealed' };
      const call = () =>
        callSource(`http://127.0.0.1:${address.port}/odata/Items`, { headers: {} }, new AbortController().signal, source);
      await expect(call()).resolves.toMatchObject({ status: 503 });
      await expect(call()).resolves.toMatchObject({ status: 503 });
      await expect(call()).rejects.toThrow('The OData source is not answering, so this call was not sent');
      // Two calls, each negotiate + authenticate; the third never left the process.
      expect(hits).toBe(4);
    } finally {
      server.close();
    }
  });
});
