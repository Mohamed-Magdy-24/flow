import { createServer, Agent as HttpAgent, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { testDestination } from '../../fixtures/approved-destination.js';
import { Agent as HttpsAgent } from 'node:https';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { pinnedRequest, OutboundRefused, type PinnedResponse } from '../../../src/shared/pinned-outbound.js';
import { resolvePublic, scriptedFetch } from './pinned-outbound-dns-rebinding-closure.js';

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
describe('exchange hook (connection-bound first hop)', () => {
    it('hands the pinned agent and judged URL to the exchange and returns its response', async () => {
      let seenAgent: HttpAgent | HttpsAgent | null = null;
      let seenUrl: URL | null = null;
      const exchange = async (agent: HttpAgent | HttpsAgent, url: URL): Promise<PinnedResponse> => {
        seenAgent = agent;
        seenUrl = url;
        const body = Buffer.from('ntlm done');
        return { status: 200, ok: true, headers: {}, text: body.toString('utf8'), body };
      };
      const res = await pinnedRequest('http://nav.example.test:7048/OData', { destination: testDestination('http://nav.example.test:7048/OData', { allowPrivate: true }), resolveHost: async () => ['192.168.1.20'], keepAliveSingleSocket: true },
        exchange,
      );
      expect(res.text).toBe('ntlm done');
      expect(seenUrl!.toString()).toBe('http://nav.example.test:7048/OData');
      expect(seenAgent).toBeInstanceOf(HttpAgent);
      expect(seenAgent!.maxSockets).toBe(1);
    });

    it('gives an https exchange an https agent', async () => {
      let seenAgent: HttpAgent | HttpsAgent | null = null;
      await pinnedRequest('https://eta.example.test/', { destination: testDestination('https://eta.example.test/', { allowPrivate: false }), resolveHost: resolvePublic },
        async (agent) => {
          seenAgent = agent;
          return { status: 204, ok: true, headers: {}, text: '', body: Buffer.alloc(0) };
        },
      );
      expect(seenAgent).toBeInstanceOf(HttpsAgent);
    });

    it('runs the exchange only on the first hop; a redirect continues as a plain request', async () => {
      let exchanges = 0;
      const { fetchImpl, calls } = scriptedFetch([new Response('after redirect')]);
      const res = await pinnedRequest('https://eta.example.test/start', { destination: testDestination('https://eta.example.test/start', { allowPrivate: false }), fetchImpl, resolveHost: resolvePublic },
        async () => {
          exchanges += 1;
          return {
            status: 302,
            ok: false,
            headers: { location: '/landed' },
            text: '',
            body: Buffer.alloc(0),
          };
        },
      );
      expect(res.text).toBe('after redirect');
      expect(exchanges).toBe(1);
      expect(calls.map((c) => c.url)).toEqual(['https://eta.example.test/landed']);
    });

    it('propagates an exchange failure', async () => {
      await expect(
        pinnedRequest('http://nav.example.test/', { destination: testDestination('http://nav.example.test/', { allowPrivate: true }), resolveHost: async () => ['192.168.1.20'] }, async () => {
          throw new Error('NTLM handshake failed');
        }),
      ).rejects.toThrow('NTLM handshake failed');
    });

    it('never runs the exchange when judging refuses the address', async () => {
      let exchanges = 0;
      await expect(
        pinnedRequest('http://evil.example.test/', { destination: testDestination('http://evil.example.test/', { allowPrivate: true }), resolveHost: async () => ['169.254.169.254'] },
          async () => {
            exchanges += 1;
            return { status: 200, ok: true, headers: {}, text: '', body: Buffer.alloc(0) };
          },
        ),
      ).rejects.toBeInstanceOf(OutboundRefused);
      expect(exchanges).toBe(0);
    });
  });
});
