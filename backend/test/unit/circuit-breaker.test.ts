import { createServer } from 'node:http';
import { describe, expect, it } from 'vitest';
import { CircuitBreaker, CircuitBreakers, CircuitOpenError, isDependencyFailureStatus } from '../../src/shared/circuit-breaker.js';
import { EtaApiClient } from '../../src/infrastructure/eta/eta-api-client.js';
import { ODataSourceService } from '../../src/application/odata-source-service.js';

const fail = () => Promise.reject(new Error('connect ECONNREFUSED'));
const ok = () => Promise.resolve('answer');

describe('circuit breaker', () => {
  it('opens after the threshold of consecutive failures and then fails without calling', async () => {
    let at = 0;
    const breaker = new CircuitBreaker('ETA', { failureThreshold: 3, cooldownMs: 30_000, now: () => at });
    let calls = 0;
    const counted = () => {
      calls += 1;
      return fail();
    };
    for (let i = 0; i < 3; i += 1) await expect(breaker.run(counted)).rejects.toThrow('ECONNREFUSED');
    expect(breaker.state).toBe('open');
    await expect(breaker.run(counted)).rejects.toBeInstanceOf(CircuitOpenError);
    await expect(breaker.run(counted)).rejects.toThrow('was not sent');
    expect(calls).toBe(3);
    at = 29_999;
    await expect(breaker.run(counted)).rejects.toBeInstanceOf(CircuitOpenError);
    expect(calls).toBe(3);
  });

  it('a success resets the consecutive count, so intermittent failures never open it', async () => {
    const breaker = new CircuitBreaker('NAV', { failureThreshold: 3, cooldownMs: 1_000, now: () => 0 });
    await expect(breaker.run(fail)).rejects.toThrow();
    await expect(breaker.run(fail)).rejects.toThrow();
    await expect(breaker.run(ok)).resolves.toBe('answer');
    await expect(breaker.run(fail)).rejects.toThrow();
    await expect(breaker.run(fail)).rejects.toThrow();
    expect(breaker.state).toBe('closed');
  });

  it('counts a returned failure result but still returns it to the caller', async () => {
    const breaker = new CircuitBreaker('ETA', { failureThreshold: 2, cooldownMs: 1_000, now: () => 0 });
    const isFailure = (status: number) => isDependencyFailureStatus(status);
    await expect(breaker.run(() => Promise.resolve(503), isFailure)).resolves.toBe(503);
    // A 4xx refusal proves the dependency answered: it resets the count.
    await expect(breaker.run(() => Promise.resolve(403), isFailure)).resolves.toBe(403);
    await expect(breaker.run(() => Promise.resolve(503), isFailure)).resolves.toBe(503);
    expect(breaker.state).toBe('closed');
    await expect(breaker.run(() => Promise.resolve(429), isFailure)).resolves.toBe(429);
    expect(breaker.state).toBe('open');
  });

  it('after the cooldown one probe runs; its success closes, its failure reopens', async () => {
    let at = 0;
    const breaker = new CircuitBreaker('ETA', { failureThreshold: 1, cooldownMs: 10_000, now: () => at });
    await expect(breaker.run(fail)).rejects.toThrow();
    at = 10_000;
    expect(breaker.state).toBe('half-open');
    await expect(breaker.run(fail)).rejects.toThrow('ECONNREFUSED');
    expect(breaker.state).toBe('open');
    at = 19_999;
    await expect(breaker.run(ok)).rejects.toBeInstanceOf(CircuitOpenError);
    at = 20_000;
    await expect(breaker.run(ok)).resolves.toBe('answer');
    expect(breaker.state).toBe('closed');
  });

  it('while the probe is in flight, concurrent calls still fail fast', async () => {
    let at = 0;
    const breaker = new CircuitBreaker('ETA', { failureThreshold: 1, cooldownMs: 1_000, now: () => at });
    await expect(breaker.run(fail)).rejects.toThrow();
    at = 1_000;
    let release: (value: string) => void = () => undefined;
    const probe = breaker.run(() => new Promise<string>((resolve) => (release = resolve)));
    await expect(breaker.run(ok)).rejects.toBeInstanceOf(CircuitOpenError);
    release('recovered');
    await expect(probe).resolves.toBe('recovered');
    expect(breaker.state).toBe('closed');
  });

  it('rejects nonsensical tuning and bounds the per-key registry', () => {
    expect(() => new CircuitBreaker('x', { failureThreshold: 0 })).toThrow(RangeError);
    expect(() => new CircuitBreaker('x', { cooldownMs: 0 })).toThrow(RangeError);
    const registry = new CircuitBreakers({}, 2);
    const first = registry.for('https://a.example', 'A');
    expect(registry.for('https://a.example', 'A')).toBe(first);
    registry.for('https://b.example', 'B');
    registry.for('https://c.example', 'C');
    expect(registry.for('https://a.example', 'A')).not.toBe(first);
  });
});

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
        { circuitBreaker: { failureThreshold: 2, cooldownMs: 60_000 } },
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
