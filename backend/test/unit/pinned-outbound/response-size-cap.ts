import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { testDestination } from '../../fixtures/approved-destination.js';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { pinnedRequest, OutboundRefused, MAX_RESPONSE_BYTES, type PinnedResponse } from '../../../src/shared/pinned-outbound.js';
import { scriptedFetch, resolvePublic } from './pinned-outbound-dns-rebinding-closure.js';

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
describe('response-size cap', () => {
    it('exports a finite default cap', () => {
      expect(MAX_RESPONSE_BYTES).toBe(25 * 1024 * 1024);
    });

    it('refuses an over-cap body over the real transport instead of truncating it', async () => {
      const port = await listen((_req, res) => {
        res.writeHead(200, { 'content-type': 'text/plain' });
        res.end('x'.repeat(4096));
      });
      await expect(
        pinnedRequest(`http://nav.example.test:${port}/flood`, { destination: testDestination(`http://nav.example.test:${port}/flood`, { allowPrivate: true }),
          maxResponseBytes: 1024,
          resolveHost: async () => ['127.0.0.1'],
        }),
      ).rejects.toThrow(new OutboundRefused('The service answered with more than 1024 bytes, which is refused'));
    });

    it('accepts a body exactly at the cap over the real transport', async () => {
      const port = await listen((_req, res) => {
        res.writeHead(200, { 'content-type': 'text/plain' });
        res.end('x'.repeat(1024));
      });
      const res = await pinnedRequest(`http://nav.example.test:${port}/exact`, { destination: testDestination(`http://nav.example.test:${port}/exact`, { allowPrivate: true }),
        maxResponseBytes: 1024,
        resolveHost: async () => ['127.0.0.1'],
      });
      expect(res.body).toHaveLength(1024);
    });

    it('refuses an over-cap body through the fetch seam, and accepts one at the cap', async () => {
      const over = scriptedFetch([new Response('x'.repeat(2048))]);
      await expect(
        pinnedRequest('https://eta.example.test/flood', { destination: testDestination('https://eta.example.test/flood', { allowPrivate: false }),
          maxResponseBytes: 1024,
          fetchImpl: over.fetchImpl,
          resolveHost: resolvePublic,
        }),
      ).rejects.toBeInstanceOf(OutboundRefused);

      const exact = scriptedFetch([new Response('x'.repeat(1024))]);
      const res = await pinnedRequest('https://eta.example.test/exact', { destination: testDestination('https://eta.example.test/exact', { allowPrivate: false }),
        maxResponseBytes: 1024,
        fetchImpl: exact.fetchImpl,
        resolveHost: resolvePublic,
      });
      expect(res.body).toHaveLength(1024);
    });

    it('refuses an over-cap exchange (NTLM) answer', async () => {
      await expect(
        pinnedRequest('http://nav.example.test/OData', { destination: testDestination('http://nav.example.test/OData', { allowPrivate: true }), maxResponseBytes: 8, resolveHost: async () => ['192.168.1.20'] },
          async (): Promise<PinnedResponse> => ({
            status: 200,
            ok: true,
            headers: {},
            text: 'x'.repeat(64),
            body: Buffer.from('x'.repeat(64)),
          }),
        ),
      ).rejects.toBeInstanceOf(OutboundRefused);
    });
  });
});
