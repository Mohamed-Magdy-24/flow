import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { testDestination } from '../../fixtures/approved-destination.js';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { pinnedRequest, OutboundRefused } from '../../../src/shared/pinned-outbound.js';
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
async function _listen(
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
describe('fetchImpl seam', () => {
    it('passes method, headers, body and signal through, with manual redirects', async () => {
      const { fetchImpl, calls } = scriptedFetch([
        new Response('{"accepted":true}', { status: 201, headers: { 'X-Receipt': 'abc' } }),
      ]);
      const controller = new AbortController();
      const res = await pinnedRequest('https://eta.example.test/submit', { destination: testDestination('https://eta.example.test/submit', { allowPrivate: false }),
        method: 'POST',
        headers: { authorization: 'Bearer token', 'content-type': 'application/json' },
        body: '{"invoice":1}',
        signal: controller.signal,
        fetchImpl,
        resolveHost: resolvePublic,
      });
      expect(calls).toEqual([
        {
          url: 'https://eta.example.test/submit',
          method: 'POST',
          headers: { authorization: 'Bearer token', 'content-type': 'application/json' },
          body: '{"invoice":1}',
          signal: controller.signal,
          redirect: 'manual',
        },
      ]);
      expect(res.status).toBe(201);
      expect(res.ok).toBe(true);
      expect(res.headers['x-receipt']).toBe('abc');
      expect(res.text).toBe('{"accepted":true}');
      expect(res.body).toEqual(Buffer.from('{"accepted":true}'));
    });

    it('defaults to GET with no body and no signal, and reports non-2xx as not ok', async () => {
      const { fetchImpl, calls } = scriptedFetch([new Response('nope', { status: 404 })]);
      const res = await pinnedRequest('https://eta.example.test/missing', { destination: testDestination('https://eta.example.test/missing', { allowPrivate: false }),
        fetchImpl,
        resolveHost: resolvePublic,
      });
      expect(calls[0]).toMatchObject({ method: 'GET', headers: {}, body: undefined, signal: undefined });
      expect(res).toMatchObject({ status: 404, ok: false, text: 'nope' });
    });

    it('preserves a binary body byte for byte', async () => {
      const bytes = new Uint8Array([0x00, 0xff, 0xfe, 0x41]);
      const { fetchImpl } = scriptedFetch([new Response(bytes, { status: 200 })]);
      const res = await pinnedRequest('https://eta.example.test/blob', { destination: testDestination('https://eta.example.test/blob', { allowPrivate: false }),
        fetchImpl,
        resolveHost: resolvePublic,
      });
      expect(res.body).toEqual(Buffer.from(bytes));
    });

    it('propagates a seam failure instead of disguising it as a refusal', async () => {
      const fetchImpl: typeof fetch = async () => {
        throw new Error('socket hang up');
      };
      await expect(
        pinnedRequest('https://eta.example.test/', { destination: testDestination('https://eta.example.test/', { allowPrivate: false }), fetchImpl, resolveHost: resolvePublic }),
      ).rejects.toThrow('socket hang up');
    });

    it('still judges the name before the seam: a private answer never reaches fetchImpl', async () => {
      const { fetchImpl, calls } = scriptedFetch([new Response('never')]);
      await expect(
        pinnedRequest('https://eta.example.test/', { destination: testDestination('https://eta.example.test/', { allowPrivate: false }),
          fetchImpl,
          resolveHost: async () => ['10.0.0.5'],
        }),
      ).rejects.toBeInstanceOf(OutboundRefused);
      expect(calls).toHaveLength(0);
    });
  });
});
