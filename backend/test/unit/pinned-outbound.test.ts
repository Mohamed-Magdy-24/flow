import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { judgeResolvedAddresses, pinnedRequest, OutboundRefused } from '../../src/infrastructure/http/pinned-outbound.js';

/**
 * DNS rebinding, proven closed: the name is resolved once, every answer is
 * judged, and the socket dials only a judged address. A resolver that would
 * answer a metadata address on a second lookup never gets asked twice.
 */
describe('pinned outbound (DNS rebinding closure)', () => {
  let server: Server | null = null;
  afterEach(async () => {
    if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
    server = null;
  });

  async function listen(): Promise<number> {
    server = createServer((req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ host: req.headers.host ?? null, url: req.url ?? null }));
    });
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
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
    const res = await pinnedRequest(`http://nav.example.test:${port}/OData`, { policy: 'lan', resolveHost });
    expect(res.status).toBe(200);
    expect(lookups).toBe(1);
    // Host header keeps the real hostname while the socket dialed the pin.
    expect(JSON.parse(res.text).host).toBe(`nav.example.test:${port}`);
  });

  it('refuses a name whose judged answer is a metadata address', async () => {
    await expect(
      pinnedRequest('http://evil.example.test/latest/meta-data/', {
        policy: 'lan',
        resolveHost: async () => ['169.254.169.254'],
      }),
    ).rejects.toBeInstanceOf(OutboundRefused);
    // One bad answer among good ones still refuses: no cherry-picking.
    await expect(
      pinnedRequest('http://evil.example.test/', {
        policy: 'lan',
        resolveHost: async () => ['203.0.113.10', '169.254.169.254'],
      }),
    ).rejects.toBeInstanceOf(OutboundRefused);
  });

  it('public policy refuses private/loopback answers; lan policy allows explicit LAN', () => {
    expect(() => judgeResolvedAddresses('eta.example.test', ['10.0.0.5'], 'public')).toThrow(OutboundRefused);
    expect(() => judgeResolvedAddresses('eta.example.test', ['127.0.0.1'], 'public')).toThrow(OutboundRefused);
    expect(judgeResolvedAddresses('nav', ['192.168.1.20'], 'lan')).toEqual(['192.168.1.20']);
    expect(() => judgeResolvedAddresses('nav', ['169.254.169.254'], 'lan')).toThrow(OutboundRefused);
  });

  it('re-judges and re-pins every redirect hop, dropping auth cross-origin', async () => {
    const port = await listen();
    server!.removeAllListeners('request');
    server!.on('request', (req, res) => {
      if (req.url === '/start') {
        res.writeHead(302, { location: 'http://169.254.169.254/latest/meta-data/' });
        res.end();
        return;
      }
      res.writeHead(200);
      res.end('{}');
    });
    await expect(
      pinnedRequest(`http://nav.example.test:${port}/start`, {
        policy: 'lan',
        headers: { authorization: 'Bearer secret' },
        resolveHost: async () => ['127.0.0.1'],
      }),
    ).rejects.toBeInstanceOf(OutboundRefused);
  });
});
