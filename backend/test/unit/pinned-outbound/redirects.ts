import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { testDestination } from '../../fixtures/approved-destination.js';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { pinnedRequest, OutboundRefused } from '../../../src/shared/pinned-outbound.js';
import { scriptedFetch, redirectTo, PUBLIC_IP, resolvePublic } from './pinned-outbound-dns-rebinding-closure.js';
describe('pinned outbound (DNS rebinding closure)', () => { let server: Server | null = null;
afterEach(async () => { if (server) { server.closeAllConnections();
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    server = null;
  });
async function listen(
    handler: (req: IncomingMessage, res: ServerResponse) => void = (req, res) => { res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ host: req.headers.host ?? null, url: req.url ?? null }));
    }, host = '127.0.0.1', ): Promise<number> { server = createServer(handler);
    await new Promise<void>((resolve) => server!.listen(0, host, resolve));
    return (server.address() as AddressInfo).port;
  }
describe('redirects', () => { it('follows a same-origin redirect, keeping Authorization, re-resolving the hop', async () => { const resolvedHosts: string[] = [];
      const { fetchImpl, calls } = scriptedFetch([redirectTo(302, '/landed'), new Response('done')]);
      const res = await pinnedRequest('https://eta.example.test/start', { destination: testDestination('https://eta.example.test/start', { allowPrivate: false }), headers: { authorization: 'Bearer token' }, fetchImpl, resolveHost: async (host) => { resolvedHosts.push(host);
          return [PUBLIC_IP];
        }, });
      expect(res.text).toBe('done');
      expect(calls.map((c) => c.url)).toEqual(['https://eta.example.test/start', 'https://eta.example.test/landed']);
      expect(calls[1]!.headers).toEqual({ authorization: 'Bearer token' });
      expect(resolvedHosts).toEqual(['eta.example.test', 'eta.example.test']);
    });
    it('refuses a cross-origin redirect instead of following it with headers stripped', async () => { const { fetchImpl, calls } = scriptedFetch([
        redirectTo(302, 'https://other.example.test/landed'), new Response('done'), ]);
      await expect(pinnedRequest('https://eta.example.test/start', { destination: testDestination('https://eta.example.test/start', { allowPrivate: false }), headers: { Authorization: 'Bearer token', 'x-api-key': 'secret-key', cookie: 'session=secret', 'x-trace': 'custom', accept: 'application/json', 'Accept-Language': 'ar-EG', 'user-agent': 'flow/1.5', }, fetchImpl, resolveHost: resolvePublic, })).rejects.toThrow(/outside the approved destination/);
      expect(calls).toHaveLength(1);
    });
    it.each([307, 308])('%i cross-origin is refused; body and trusted headers never replay elsewhere', async (status) => { const { fetchImpl, calls } = scriptedFetch([
        redirectTo(status, 'https://other.example.test/landed'), new Response('done'), ]);
      await expect(pinnedRequest('https://eta.example.test/submit', { destination: testDestination('https://eta.example.test/submit', { allowPrivate: false }), method: 'POST', headers: { authorization: 'Bearer token', 'x-api-key': 'secret-key',
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: '{"invoice":1,"secret":"do-not-replay"}',
        fetchImpl,
        resolveHost: resolvePublic,
      })).rejects.toThrow(/outside the approved destination/);
      expect(calls).toHaveLength(1);
    });
    it('refuses a redirect when only the port changes (still outside the destination)', async () => {
      const { fetchImpl, calls } = scriptedFetch([
        redirectTo(307, 'https://eta.example.test:8443/landed'),
        new Response('done'),
      ]);
      await expect(pinnedRequest('https://eta.example.test/start', { destination: testDestination('https://eta.example.test/start', { allowPrivate: false }),
        headers: { authorization: 'Bearer token' },
        fetchImpl,
        resolveHost: resolvePublic,
      })).rejects.toThrow(/outside the approved destination/);
      expect(calls).toHaveLength(1);
    });
    it.each([301, 302, 303])('%i turns a POST into a GET and drops body and content-type', async (status) => {
      const { fetchImpl, calls } = scriptedFetch([redirectTo(status, '/landed'), new Response('done')]);
      await pinnedRequest('https://eta.example.test/submit', { destination: testDestination('https://eta.example.test/submit', { allowPrivate: false }),
        method: 'POST',
        headers: { 'Content-Type': 'application/json', authorization: 'Bearer token' },
        body: '{"invoice":1}',
        fetchImpl,
        resolveHost: resolvePublic,
      });
      expect(calls[1]).toMatchObject({ method: 'GET', body: undefined });
      expect(calls[1]!.headers).toEqual({ authorization: 'Bearer token' });
    });
    it('303 turns any method into GET; 301 keeps a non-POST method and body', async () => {
      const seeOther = scriptedFetch([redirectTo(303, '/landed'), new Response('done')]);
      await pinnedRequest('https://eta.example.test/item', { destination: testDestination('https://eta.example.test/item', { allowPrivate: false }),
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: '{}',
        fetchImpl: seeOther.fetchImpl,
        resolveHost: resolvePublic,
      });
      expect(seeOther.calls[1]).toMatchObject({ method: 'GET', body: undefined, headers: {} });
      const moved = scriptedFetch([redirectTo(301, '/landed'), new Response('done')]);
      await pinnedRequest('https://eta.example.test/item', { destination: testDestination('https://eta.example.test/item', { allowPrivate: false }),
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: '{}',
        fetchImpl: moved.fetchImpl,
        resolveHost: resolvePublic,
      });
      expect(moved.calls[1]).toMatchObject({
        method: 'PUT',
        body: '{}',
        headers: { 'content-type': 'application/json' },
      });
    });
    it.each([307, 308])('%i preserves method, body and content-type', async (status) => {
      const { fetchImpl, calls } = scriptedFetch([redirectTo(status, '/landed'), new Response('done')]);
      await pinnedRequest('https://eta.example.test/submit', { destination: testDestination('https://eta.example.test/submit', { allowPrivate: false }),
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{"invoice":1}',
        fetchImpl,
        resolveHost: resolvePublic,
      });
      expect(calls[1]).toMatchObject({
        method: 'POST',
        body: '{"invoice":1}',
        headers: { 'content-type': 'application/json' },
      });
    });
    it('allows three redirects and refuses the fourth', async () => {
      const three = scriptedFetch([
        redirectTo(302, '/hop-1'),
        redirectTo(302, '/hop-2'),
        redirectTo(302, '/hop-3'),
        new Response('landed'),
      ]);
      const res = await pinnedRequest('https://eta.example.test/start', { destination: testDestination('https://eta.example.test/start', { allowPrivate: false }),
        fetchImpl: three.fetchImpl,
        resolveHost: resolvePublic,
      });
      expect(res.text).toBe('landed');
      expect(three.calls).toHaveLength(4);
      const endless = scriptedFetch([
        redirectTo(302, '/loop'),
        redirectTo(302, '/loop'),
        redirectTo(302, '/loop'),
        redirectTo(302, '/loop'),
        new Response('never reached'),
      ]);
      await expect(
        pinnedRequest('https://eta.example.test/start', { destination: testDestination('https://eta.example.test/start', { allowPrivate: false }),
          fetchImpl: endless.fetchImpl,
          resolveHost: resolvePublic,
        }),
      ).rejects.toThrow(new OutboundRefused('The service redirected too many times'));
      expect(endless.calls).toHaveLength(4);
    });
    it('returns a redirect status without a Location instead of following it', async () => {
      const { fetchImpl, calls } = scriptedFetch([new Response('see elsewhere', { status: 302 })]);
      const res = await pinnedRequest('https://eta.example.test/start', { destination: testDestination('https://eta.example.test/start', { allowPrivate: false }),
        fetchImpl,
        resolveHost: resolvePublic,
      });
      expect(res).toMatchObject({ status: 302, ok: false, text: 'see elsewhere' });
      expect(calls).toHaveLength(1);
    });
    it('refuses a redirect to another host, whatever it resolves to', async () => {
      const { fetchImpl, calls } = scriptedFetch([
        redirectTo(302, 'https://inside.example.test/'),
        new Response('never'),
      ]);
      await expect(
        pinnedRequest('https://eta.example.test/start', { destination: testDestination('https://eta.example.test/start', { allowPrivate: false }),
          fetchImpl,
          resolveHost: async (host) => (host === 'inside.example.test' ? ['192.168.1.5'] : [PUBLIC_IP]),
        }),
      ).rejects.toBeInstanceOf(OutboundRefused);
      expect(calls).toHaveLength(1);
    });
    it('follows a redirect over the real transport, re-pinning the second hop', async () => {
      const seen: { url: string | undefined; authorization: string | undefined }[] = [];
      const port = await listen((req, res) => {
        seen.push({ url: req.url, authorization: req.headers.authorization });
        if (req.url === '/start') {
          res.writeHead(302, { location: '/landed' });
          res.end();
          return;
        }
        res.writeHead(200, { 'content-type': 'text/plain' });
        res.end('landed');
      });
      let lookups = 0;
      const res = await pinnedRequest(`http://nav.example.test:${port}/start`, { destination: testDestination(`http://nav.example.test:${port}/start`, { allowPrivate: true }),
        headers: { authorization: 'Bearer token' },
        resolveHost: async () => {
          lookups += 1;
          return ['127.0.0.1'];
        },
      });
      expect(res.text).toBe('landed');
      expect(lookups).toBe(2);
      expect(seen).toEqual([
        { url: '/start', authorization: 'Bearer token' },
        { url: '/landed', authorization: 'Bearer token' },
      ]);
    });
  });
});
