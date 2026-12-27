import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { testDestination } from '../../fixtures/approved-destination.js';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { judgeResolvedAddresses, pinnedRequest, OutboundRefused } from '../../../src/shared/pinned-outbound.js';

export const PUBLIC_IP = '203.0.113.10';

export const resolvePublic = async (): Promise<readonly string[]> => [PUBLIC_IP];

export interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
  signal: AbortSignal | null | undefined;
  redirect: string | undefined;
}

export function scriptedFetch(script: readonly Response[]): { fetchImpl: typeof fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? 'GET',
      headers: { ...((init?.headers ?? {}) as Record<string, string>) },
      body: init?.body === undefined ? undefined : String(init.body),
      signal: init?.signal,
      redirect: init?.redirect,
    });
    const next = script[calls.length - 1];
    if (!next) throw new Error(`scriptedFetch: no scripted response for call ${calls.length}`);
    return next;
  };
  return { fetchImpl, calls };
}

export const redirectTo = (status: number, location: string): Response =>
  new Response(null, { status, headers: { location } });

describe('pinned outbound (DNS rebinding closure)', () => {
let server: Server | null = null;
afterEach(async () => {
    if (server) {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    server = null;
  });
async function listen(
    handler: (req: IncomingMessage, res: ServerResponse) => void = (req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ host: req.headers.host ?? null, url: req.url ?? null }));
    },
    host = '127.0.0.1',
  ): Promise<number> {
    server = createServer(handler);
    await new Promise<void>((resolve) => server!.listen(0, host, resolve));
    return (server.address() as AddressInfo).port;
  }
it('resolves once and dials the judged address, even if DNS would rebind', async () => {
    const port = await listen();
    let lookups = 0;
    const resolveHost = async (): Promise<readonly string[]> => {
      lookups += 1;
      // First answer: the judged LAN address. A second lookup would rebind
      // to the cloud metadata endpoint — it must never happen.
      return lookups === 1 ? ['127.0.0.1'] : ['169.254.169.254'];
    };
    const res = await pinnedRequest(`http://nav.example.test:${port}/OData`, { destination: testDestination(`http://nav.example.test:${port}/OData`, { allowPrivate: true }), resolveHost });
    expect(res.status).toBe(200);
    expect(lookups).toBe(1);
    // Host header keeps the real hostname while the socket dialed the pin.
    expect(JSON.parse(res.text).host).toBe(`nav.example.test:${port}`);
  });
it('refuses a name whose judged answer is a metadata address', async () => {
    await expect(
      pinnedRequest('http://evil.example.test/latest/meta-data/', { destination: testDestination('http://evil.example.test/latest/meta-data/', { allowPrivate: true }),
        resolveHost: async () => ['169.254.169.254'],
      }),
    ).rejects.toBeInstanceOf(OutboundRefused);
    // One bad answer among good ones still refuses: no cherry-picking.
    await expect(
      pinnedRequest('http://evil.example.test/', { destination: testDestination('http://evil.example.test/', { allowPrivate: true }),
        resolveHost: async () => ['203.0.113.10', '169.254.169.254'],
      }),
    ).rejects.toBeInstanceOf(OutboundRefused);
  });
it('public policy refuses private/loopback answers; lan policy allows explicit LAN', () => {
    expect(() => judgeResolvedAddresses('eta.example.test', ['10.0.0.5'], testDestination('https://eta.example.test/', { allowPrivate: false }))).toThrow(OutboundRefused);
    expect(() => judgeResolvedAddresses('eta.example.test', ['127.0.0.1'], testDestination('https://eta.example.test/', { allowPrivate: false }))).toThrow(OutboundRefused);
    expect(judgeResolvedAddresses('nav', ['192.168.1.20'], testDestination('http://nav.example.test/', { allowPrivate: true }))).toEqual(['192.168.1.20']);
    expect(() => judgeResolvedAddresses('nav', ['169.254.169.254'], testDestination('http://nav.example.test/', { allowPrivate: true }))).toThrow(OutboundRefused);
  });
it('re-judges and re-pins every redirect hop, dropping auth cross-origin', async () => {
    const port = await listen((req, res) => {
      if (req.url === '/start') {
        res.writeHead(302, { location: 'http://169.254.169.254/latest/meta-data/' });
        res.end();
        return;
      }
      res.writeHead(200);
      res.end('{}');
    });
    await expect(
      pinnedRequest(`http://nav.example.test:${port}/start`, { destination: testDestination(`http://nav.example.test:${port}/start`, { allowPrivate: true }),
        headers: { authorization: 'Bearer secret' },
        resolveHost: async () => ['127.0.0.1'],
      }),
    ).rejects.toBeInstanceOf(OutboundRefused);
  });
describe('judgeResolvedAddresses', () => {
    it('refuses an empty answer as unresolvable, naming the host', () => {
      expect(() => judgeResolvedAddresses('gone.example.test', [], testDestination('https://eta.example.test/', { allowPrivate: false }))).toThrow(
        new OutboundRefused('The address gone.example.test could not be resolved'),
      );
      expect(() => judgeResolvedAddresses('gone.example.test', [], testDestination('http://nav.example.test/', { allowPrivate: true }))).toThrow(OutboundRefused);
    });

    it('accepts public answers under both policies and returns them unchanged', () => {
      const addresses = [PUBLIC_IP, '198.51.100.7', '2001:db8::1'];
      expect(judgeResolvedAddresses('eta.example.test', addresses, testDestination('https://eta.example.test/', { allowPrivate: false }))).toBe(addresses);
      expect(judgeResolvedAddresses('eta.example.test', addresses, testDestination('http://nav.example.test/', { allowPrivate: true }))).toBe(addresses);
    });

    it('public policy refuses every private shape, including IPv6 and mapped IPv4', () => {
      for (const address of ['172.16.0.9', '100.64.0.9', '::1', 'fd00::5', 'fc00::5', '::ffff:10.0.0.5']) {
        expect(() => judgeResolvedAddresses('eta.example.test', [address], testDestination('https://eta.example.test/', { allowPrivate: false })), address).toThrow(
          OutboundRefused,
        );
        // The same answers are legitimate explicit LAN configuration.
        expect(judgeResolvedAddresses('nav', [address], testDestination('http://nav.example.test/', { allowPrivate: true }))).toEqual([address]);
      }
    });

    it('refuses blocked shapes under both policies, including mapped metadata', () => {
      for (const address of ['0.0.0.0', '::', 'fe80::1', 'febf::1', '100.100.100.200', '::ffff:169.254.169.254']) {
        expect(() => judgeResolvedAddresses('x.example.test', [address], testDestination('http://nav.example.test/', { allowPrivate: true })), address).toThrow(OutboundRefused);
        expect(() => judgeResolvedAddresses('x.example.test', [address], testDestination('https://eta.example.test/', { allowPrivate: false })), address).toThrow(OutboundRefused);
      }
    });

    it('one private answer among public ones refuses the whole name under public policy', () => {
      expect(() => judgeResolvedAddresses('eta.example.test', [PUBLIC_IP, '192.168.1.1'], testDestination('https://eta.example.test/', { allowPrivate: false }))).toThrow(
        /inside the local network/,
      );
    });
  });
});
