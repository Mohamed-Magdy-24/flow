import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { testDestination } from '../../fixtures/approved-destination.js';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { pinnedRequest } from '../../../src/shared/pinned-outbound.js';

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
describe('real transport', () => {
    it('sends method, headers and body, and joins repeated response headers', async () => {
      const received: { method: string | undefined; body: string; trace: string | undefined }[] = [];
      const port = await listen((req, res) => {
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          received.push({
            method: req.method,
            body: Buffer.concat(chunks).toString('utf8'),
            trace: req.headers['x-trace'] as string | undefined,
          });
          res.writeHead(201, { 'set-cookie': ['a=1', 'b=2'], 'x-receipt': 'xyz' });
          res.end('created');
        });
      });
      const res = await pinnedRequest(`http://nav.example.test:${port}/submit`, { destination: testDestination(`http://nav.example.test:${port}/submit`, { allowPrivate: true }),
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-trace': 'trace-1' },
        body: '{"invoice":1}',
        resolveHost: async () => ['127.0.0.1'],
      });
      expect(received).toEqual([{ method: 'POST', body: '{"invoice":1}', trace: 'trace-1' }]);
      expect(res).toMatchObject({ status: 201, ok: true, text: 'created' });
      expect(res.headers['set-cookie']).toBe('a=1, b=2');
      expect(res.headers['x-receipt']).toBe('xyz');
    });

    it('reports a real non-2xx as not ok with its body intact', async () => {
      const port = await listen((_req, res) => {
        res.writeHead(503, { 'content-type': 'text/plain' });
        res.end('erp down');
      });
      const res = await pinnedRequest(`http://nav.example.test:${port}/`, { destination: testDestination(`http://nav.example.test:${port}/`, { allowPrivate: true }),
        resolveHost: async () => ['127.0.0.1'],
      });
      expect(res).toMatchObject({ status: 503, ok: false, text: 'erp down' });
    });

    it('rejects when the judged address refuses the connection', async () => {
      const port = await listen();
      await new Promise<void>((resolve) => server!.close(() => resolve()));
      server = null;
      await expect(
        pinnedRequest(`http://nav.example.test:${port}/`, { destination: testDestination(`http://nav.example.test:${port}/`, { allowPrivate: true }),
          resolveHost: async () => ['127.0.0.1'],
        }),
      ).rejects.toMatchObject({ code: 'ECONNREFUSED' });
    });

    it('rejects an https request pinned to a plain-http endpoint (TLS handshake)', async () => {
      const port = await listen();
      await expect(
        pinnedRequest(`https://nav.example.test:${port}/`, { destination: testDestination(`https://nav.example.test:${port}/`, { allowPrivate: true }),
          resolveHost: async () => ['127.0.0.1'],
        }),
      ).rejects.toThrow();
    });

    it('honours the abort signal on a hanging response', async () => {
      let markReceived: () => void = () => undefined;
      const received = new Promise<void>((resolve) => {
        markReceived = resolve;
      });
      const port = await listen(() => {
        markReceived();
        // Never answer: only the abort can settle this request.
      });
      const controller = new AbortController();
      const pending = pinnedRequest(`http://nav.example.test:${port}/hang`, { destination: testDestination(`http://nav.example.test:${port}/hang`, { allowPrivate: true }),
        signal: controller.signal,
        resolveHost: async () => ['127.0.0.1'],
      });
      const assertion = expect(pending).rejects.toThrow();
      await received;
      controller.abort();
      await assertion;
    });
  });
});
