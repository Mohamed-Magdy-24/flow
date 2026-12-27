import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { testDestination } from '../../fixtures/approved-destination.js';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { pinnedRequest, OutboundRefused } from '../../../src/shared/pinned-outbound.js';
import { scriptedFetch, PUBLIC_IP } from './pinned-outbound-dns-rebinding-closure.js';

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
describe('address judging before any dial', () => {
    it('refuses an unresolvable name (resolver throws) without dialing', async () => {
      const { fetchImpl, calls } = scriptedFetch([new Response('never')]);
      await expect(
        pinnedRequest('https://gone.example.test/', { destination: testDestination('https://gone.example.test/', { allowPrivate: false }),
          fetchImpl,
          resolveHost: async () => {
            throw new Error('ENOTFOUND');
          },
        }),
      ).rejects.toThrow(new OutboundRefused('The address gone.example.test could not be resolved'));
      expect(calls).toHaveLength(0);
    });

    it('refuses an empty resolution without dialing', async () => {
      const { fetchImpl, calls } = scriptedFetch([new Response('never')]);
      await expect(
        pinnedRequest('https://gone.example.test/', { destination: testDestination('https://gone.example.test/', { allowPrivate: false }), fetchImpl, resolveHost: async () => [] }),
      ).rejects.toBeInstanceOf(OutboundRefused);
      expect(calls).toHaveLength(0);
    });

    it('refuses malformed, non-http and credential-bearing addresses before resolving', async () => {
      let lookups = 0;
      const resolveHost = async (): Promise<readonly string[]> => {
        lookups += 1;
        return [PUBLIC_IP];
      };
      for (const url of ['not a url', 'ftp://files.example.test/', 'https://user:secret@eta.example.test/']) {
        await expect(pinnedRequest(url, { destination: testDestination(url, { allowPrivate: false }), resolveHost }), url).rejects.toBeInstanceOf(
          OutboundRefused,
        );
      }
      expect(lookups).toBe(0);
    });

    it('judges an IPv4 literal directly, never asking the resolver', async () => {
      const port = await listen();
      const res = await pinnedRequest(`http://127.0.0.1:${port}/literal`, { destination: testDestination(`http://127.0.0.1:${port}/literal`, { allowPrivate: true }),
        resolveHost: async () => {
          throw new Error('resolver must not be asked for a literal');
        },
      });
      expect(res.status).toBe(200);
      expect(JSON.parse(res.text).url).toBe('/literal');
    });

    it('judges IPv6 literals directly and applies the policy to them', async () => {
      const { fetchImpl, calls } = scriptedFetch([new Response('v6 ok', { status: 200 })]);
      const noResolve = async (): Promise<readonly string[]> => {
        throw new Error('resolver must not be asked for a literal');
      };
      const res = await pinnedRequest('https://[2001:db8::1]/eta', { destination: testDestination('https://[2001:db8::1]/eta', { allowPrivate: false }),
        fetchImpl,
        resolveHost: noResolve,
      });
      expect(res.text).toBe('v6 ok');
      // Loopback literal: refused for a public service, allowed as explicit LAN.
      await expect(
        pinnedRequest('http://[::1]/', { destination: testDestination('http://[::1]/', { allowPrivate: false }), fetchImpl, resolveHost: noResolve }),
      ).rejects.toBeInstanceOf(OutboundRefused);
      // A private IPv4 literal is likewise refused under public policy…
      await expect(
        pinnedRequest('http://10.0.0.5/', { destination: testDestination('http://10.0.0.5/', { allowPrivate: false }), fetchImpl, resolveHost: noResolve }),
      ).rejects.toBeInstanceOf(OutboundRefused);
      // …and a metadata literal is refused under either policy.
      await expect(
        pinnedRequest('http://169.254.169.254/latest/meta-data/', { destination: testDestination('http://169.254.169.254/latest/meta-data/', { allowPrivate: true }),
          fetchImpl,
          resolveHost: noResolve,
        }),
      ).rejects.toBeInstanceOf(OutboundRefused);
      expect(calls).toHaveLength(1);
    });

    it('resolves through the system resolver when no seam is given (localhost)', async () => {
      // Dual-stack listen so whichever family localhost answers with, the pin lands.
      const port = await listen(undefined, '::');
      const res = await pinnedRequest(`http://localhost:${port}/system-dns`, { destination: testDestination(`http://localhost:${port}/system-dns`, { allowPrivate: true }) });
      expect(res.status).toBe(200);
      expect(JSON.parse(res.text).host).toBe(`localhost:${port}`);
    });
  });
});
