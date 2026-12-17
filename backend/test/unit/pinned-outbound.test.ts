import { createServer, Agent as HttpAgent, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { Agent as HttpsAgent } from 'node:https';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import {
  judgeResolvedAddresses,
  pinnedAgent,
  pinnedRequest,
  OutboundRefused,
  MAX_RESPONSE_BYTES,
  type PinnedResponse,
} from '../../src/shared/pinned-outbound.js';

/**
 * DNS rebinding, proven closed: the name is resolved once, every answer is
 * judged, and the socket dials only a judged address. A resolver that would
 * answer a metadata address on a second lookup never gets asked twice.
 *
 * The redirect / seam behaviour is exercised through the fetchImpl seam with
 * real Response objects (the seam replaces only the socket dial, after
 * judging and pinning), and the transport itself against real local servers.
 */

const PUBLIC_IP = '203.0.113.10'; // TEST-NET-3: public by policy, never dialed through the seam.
const resolvePublic = async (): Promise<readonly string[]> => [PUBLIC_IP];

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
  signal: AbortSignal | null | undefined;
  redirect: string | undefined;
}

/** A fetchImpl seam that records every hop and answers from a script of real Responses. */
function scriptedFetch(script: readonly Response[]): { fetchImpl: typeof fetch; calls: RecordedCall[] } {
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

const redirectTo = (status: number, location: string): Response =>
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
      pinnedRequest(`http://nav.example.test:${port}/start`, {
        policy: 'lan',
        headers: { authorization: 'Bearer secret' },
        resolveHost: async () => ['127.0.0.1'],
      }),
    ).rejects.toBeInstanceOf(OutboundRefused);
  });

  describe('judgeResolvedAddresses', () => {
    it('refuses an empty answer as unresolvable, naming the host', () => {
      expect(() => judgeResolvedAddresses('gone.example.test', [], 'public')).toThrow(
        new OutboundRefused('The address gone.example.test could not be resolved'),
      );
      expect(() => judgeResolvedAddresses('gone.example.test', [], 'lan')).toThrow(OutboundRefused);
    });

    it('accepts public answers under both policies and returns them unchanged', () => {
      const addresses = [PUBLIC_IP, '198.51.100.7', '2001:db8::1'];
      expect(judgeResolvedAddresses('eta.example.test', addresses, 'public')).toBe(addresses);
      expect(judgeResolvedAddresses('eta.example.test', addresses, 'lan')).toBe(addresses);
    });

    it('public policy refuses every private shape, including IPv6 and mapped IPv4', () => {
      for (const address of ['172.16.0.9', '100.64.0.9', '::1', 'fd00::5', 'fc00::5', '::ffff:10.0.0.5']) {
        expect(() => judgeResolvedAddresses('eta.example.test', [address], 'public'), address).toThrow(
          OutboundRefused,
        );
        // The same answers are legitimate explicit LAN configuration.
        expect(judgeResolvedAddresses('nav', [address], 'lan')).toEqual([address]);
      }
    });

    it('refuses blocked shapes under both policies, including mapped metadata', () => {
      for (const address of ['0.0.0.0', '::', 'fe80::1', 'febf::1', '100.100.100.200', '::ffff:169.254.169.254']) {
        expect(() => judgeResolvedAddresses('x.example.test', [address], 'lan'), address).toThrow(OutboundRefused);
        expect(() => judgeResolvedAddresses('x.example.test', [address], 'public'), address).toThrow(OutboundRefused);
      }
    });

    it('one private answer among public ones refuses the whole name under public policy', () => {
      expect(() => judgeResolvedAddresses('eta.example.test', [PUBLIC_IP, '192.168.1.1'], 'public')).toThrow(
        /inside the local network/,
      );
    });
  });

  describe('pinnedAgent', () => {
    type PinnedLookup = (
      hostname: string,
      options: { all?: boolean },
      callback: (
        err: NodeJS.ErrnoException | null,
        address?: string | { address: string; family: number }[],
        family?: number,
      ) => void,
    ) => void;
    const lookupOf = (agent: HttpAgent | HttpsAgent): PinnedLookup =>
      (agent as unknown as { options: { lookup: PinnedLookup } }).options.lookup;

    it('builds an https agent for https: and an http agent otherwise', () => {
      const https = pinnedAgent('https:', [PUBLIC_IP]);
      const http = pinnedAgent('http:', [PUBLIC_IP]);
      try {
        expect(https).toBeInstanceOf(HttpsAgent);
        expect(http).toBeInstanceOf(HttpAgent);
        expect(http).not.toBeInstanceOf(HttpsAgent);
      } finally {
        https.destroy();
        http.destroy();
      }
    });

    it('its lookup can only answer with the judged addresses, whatever hostname is asked', async () => {
      const agent = pinnedAgent('https:', ['192.168.1.20', '2001:db8::1']);
      try {
        const lookup = lookupOf(agent);
        const all = await new Promise<{ address: string; family: number }[]>((resolve, reject) => {
          lookup('anything.example.test', { all: true }, (err, address) =>
            err ? reject(err) : resolve(address as { address: string; family: number }[]),
          );
        });
        expect(all).toEqual([
          { address: '192.168.1.20', family: 4 },
          { address: '2001:db8::1', family: 6 },
        ]);
        const single = await new Promise<{ address: string; family: number }>((resolve, reject) => {
          lookup('anything.example.test', {}, (err, address, family) =>
            err ? reject(err) : resolve({ address: address as string, family: family as number }),
          );
        });
        expect(single).toEqual({ address: '192.168.1.20', family: 4 });
      } finally {
        agent.destroy();
      }
    });

    it('single-socket mode keeps one keep-alive socket; the default does not', () => {
      const single = pinnedAgent('http:', ['127.0.0.1'], true);
      const plain = pinnedAgent('http:', ['127.0.0.1']);
      try {
        expect(single.maxSockets).toBe(1);
        expect((single as unknown as { keepAlive: boolean }).keepAlive).toBe(true);
        expect(plain.maxSockets).toBe(Infinity);
      } finally {
        single.destroy();
        plain.destroy();
      }
    });
  });

  describe('address judging before any dial', () => {
    it('refuses an unresolvable name (resolver throws) without dialing', async () => {
      const { fetchImpl, calls } = scriptedFetch([new Response('never')]);
      await expect(
        pinnedRequest('https://gone.example.test/', {
          policy: 'public',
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
        pinnedRequest('https://gone.example.test/', { policy: 'public', fetchImpl, resolveHost: async () => [] }),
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
        await expect(pinnedRequest(url, { policy: 'public', resolveHost }), url).rejects.toBeInstanceOf(
          OutboundRefused,
        );
      }
      expect(lookups).toBe(0);
    });

    it('judges an IPv4 literal directly, never asking the resolver', async () => {
      const port = await listen();
      const res = await pinnedRequest(`http://127.0.0.1:${port}/literal`, {
        policy: 'lan',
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
      const res = await pinnedRequest('https://[2001:db8::1]/eta', {
        policy: 'public',
        fetchImpl,
        resolveHost: noResolve,
      });
      expect(res.text).toBe('v6 ok');
      // Loopback literal: refused for a public service, allowed as explicit LAN.
      await expect(
        pinnedRequest('http://[::1]/', { policy: 'public', fetchImpl, resolveHost: noResolve }),
      ).rejects.toBeInstanceOf(OutboundRefused);
      // A private IPv4 literal is likewise refused under public policy…
      await expect(
        pinnedRequest('http://10.0.0.5/', { policy: 'public', fetchImpl, resolveHost: noResolve }),
      ).rejects.toBeInstanceOf(OutboundRefused);
      // …and a metadata literal is refused under either policy.
      await expect(
        pinnedRequest('http://169.254.169.254/latest/meta-data/', {
          policy: 'lan',
          fetchImpl,
          resolveHost: noResolve,
        }),
      ).rejects.toBeInstanceOf(OutboundRefused);
      expect(calls).toHaveLength(1);
    });

    it('resolves through the system resolver when no seam is given (localhost)', async () => {
      // Dual-stack listen so whichever family localhost answers with, the pin lands.
      const port = await listen(undefined, '::');
      const res = await pinnedRequest(`http://localhost:${port}/system-dns`, { policy: 'lan' });
      expect(res.status).toBe(200);
      expect(JSON.parse(res.text).host).toBe(`localhost:${port}`);
    });
  });

  describe('fetchImpl seam', () => {
    it('passes method, headers, body and signal through, with manual redirects', async () => {
      const { fetchImpl, calls } = scriptedFetch([
        new Response('{"accepted":true}', { status: 201, headers: { 'X-Receipt': 'abc' } }),
      ]);
      const controller = new AbortController();
      const res = await pinnedRequest('https://eta.example.test/submit', {
        policy: 'public',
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
      const res = await pinnedRequest('https://eta.example.test/missing', {
        policy: 'public',
        fetchImpl,
        resolveHost: resolvePublic,
      });
      expect(calls[0]).toMatchObject({ method: 'GET', headers: {}, body: undefined, signal: undefined });
      expect(res).toMatchObject({ status: 404, ok: false, text: 'nope' });
    });

    it('preserves a binary body byte for byte', async () => {
      const bytes = new Uint8Array([0x00, 0xff, 0xfe, 0x41]);
      const { fetchImpl } = scriptedFetch([new Response(bytes, { status: 200 })]);
      const res = await pinnedRequest('https://eta.example.test/blob', {
        policy: 'public',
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
        pinnedRequest('https://eta.example.test/', { policy: 'public', fetchImpl, resolveHost: resolvePublic }),
      ).rejects.toThrow('socket hang up');
    });

    it('still judges the name before the seam: a private answer never reaches fetchImpl', async () => {
      const { fetchImpl, calls } = scriptedFetch([new Response('never')]);
      await expect(
        pinnedRequest('https://eta.example.test/', {
          policy: 'public',
          fetchImpl,
          resolveHost: async () => ['10.0.0.5'],
        }),
      ).rejects.toBeInstanceOf(OutboundRefused);
      expect(calls).toHaveLength(0);
    });
  });

  describe('redirects', () => {
    it('follows a same-origin redirect, keeping Authorization, re-resolving the hop', async () => {
      const resolvedHosts: string[] = [];
      const { fetchImpl, calls } = scriptedFetch([redirectTo(302, '/landed'), new Response('done')]);
      const res = await pinnedRequest('https://eta.example.test/start', {
        policy: 'public',
        headers: { authorization: 'Bearer token' },
        fetchImpl,
        resolveHost: async (host) => {
          resolvedHosts.push(host);
          return [PUBLIC_IP];
        },
      });
      expect(res.text).toBe('done');
      expect(calls.map((c) => c.url)).toEqual(['https://eta.example.test/start', 'https://eta.example.test/landed']);
      expect(calls[1]!.headers).toEqual({ authorization: 'Bearer token' });
      expect(resolvedHosts).toEqual(['eta.example.test', 'eta.example.test']);
    });

    it('drops Authorization and every custom/secret header cross-origin, keeping only the safe allowlist', async () => {
      const { fetchImpl, calls } = scriptedFetch([
        redirectTo(302, 'https://other.example.test/landed'),
        new Response('done'),
      ]);
      await pinnedRequest('https://eta.example.test/start', {
        policy: 'public',
        headers: {
          Authorization: 'Bearer token',
          'x-api-key': 'secret-key',
          cookie: 'session=secret',
          'x-trace': 'custom',
          accept: 'application/json',
          'Accept-Language': 'ar-EG',
          'user-agent': 'flow/1.5',
        },
        fetchImpl,
        resolveHost: resolvePublic,
      });
      expect(calls[1]!.url).toBe('https://other.example.test/landed');
      expect(calls[1]!.headers).toEqual({
        accept: 'application/json',
        'Accept-Language': 'ar-EG',
        'user-agent': 'flow/1.5',
      });
    });

    it.each([307, 308])('%i cross-origin keeps the method but strips body and trusted headers', async (status) => {
      const { fetchImpl, calls } = scriptedFetch([
        redirectTo(status, 'https://other.example.test/landed'),
        new Response('done'),
      ]);
      await pinnedRequest('https://eta.example.test/submit', {
        policy: 'public',
        method: 'POST',
        headers: {
          authorization: 'Bearer token',
          'x-api-key': 'secret-key',
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: '{"invoice":1,"secret":"do-not-replay"}',
        fetchImpl,
        resolveHost: resolvePublic,
      });
      expect(calls[1]).toMatchObject({ method: 'POST', body: undefined });
      expect(calls[1]!.headers).toEqual({ accept: 'application/json' });
    });

    it('drops Authorization when only the port changes (still another origin)', async () => {
      const { fetchImpl, calls } = scriptedFetch([
        redirectTo(307, 'https://eta.example.test:8443/landed'),
        new Response('done'),
      ]);
      await pinnedRequest('https://eta.example.test/start', {
        policy: 'public',
        headers: { authorization: 'Bearer token' },
        fetchImpl,
        resolveHost: resolvePublic,
      });
      expect(calls[1]!.headers).toEqual({});
    });

    it.each([301, 302, 303])('%i turns a POST into a GET and drops body and content-type', async (status) => {
      const { fetchImpl, calls } = scriptedFetch([redirectTo(status, '/landed'), new Response('done')]);
      await pinnedRequest('https://eta.example.test/submit', {
        policy: 'public',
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
      await pinnedRequest('https://eta.example.test/item', {
        policy: 'public',
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: '{}',
        fetchImpl: seeOther.fetchImpl,
        resolveHost: resolvePublic,
      });
      expect(seeOther.calls[1]).toMatchObject({ method: 'GET', body: undefined, headers: {} });

      const moved = scriptedFetch([redirectTo(301, '/landed'), new Response('done')]);
      await pinnedRequest('https://eta.example.test/item', {
        policy: 'public',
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
      await pinnedRequest('https://eta.example.test/submit', {
        policy: 'public',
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
      const res = await pinnedRequest('https://eta.example.test/start', {
        policy: 'public',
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
        pinnedRequest('https://eta.example.test/start', {
          policy: 'public',
          fetchImpl: endless.fetchImpl,
          resolveHost: resolvePublic,
        }),
      ).rejects.toThrow(new OutboundRefused('The service redirected too many times'));
      expect(endless.calls).toHaveLength(4);
    });

    it('returns a redirect status without a Location instead of following it', async () => {
      const { fetchImpl, calls } = scriptedFetch([new Response('see elsewhere', { status: 302 })]);
      const res = await pinnedRequest('https://eta.example.test/start', {
        policy: 'public',
        fetchImpl,
        resolveHost: resolvePublic,
      });
      expect(res).toMatchObject({ status: 302, ok: false, text: 'see elsewhere' });
      expect(calls).toHaveLength(1);
    });

    it('re-judges a redirect target: a hop resolving inside is refused under public policy', async () => {
      const { fetchImpl, calls } = scriptedFetch([
        redirectTo(302, 'https://inside.example.test/'),
        new Response('never'),
      ]);
      await expect(
        pinnedRequest('https://eta.example.test/start', {
          policy: 'public',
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
      const res = await pinnedRequest(`http://nav.example.test:${port}/start`, {
        policy: 'lan',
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
        pinnedRequest(`http://nav.example.test:${port}/flood`, {
          policy: 'lan',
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
      const res = await pinnedRequest(`http://nav.example.test:${port}/exact`, {
        policy: 'lan',
        maxResponseBytes: 1024,
        resolveHost: async () => ['127.0.0.1'],
      });
      expect(res.body).toHaveLength(1024);
    });

    it('refuses an over-cap body through the fetch seam, and accepts one at the cap', async () => {
      const over = scriptedFetch([new Response('x'.repeat(2048))]);
      await expect(
        pinnedRequest('https://eta.example.test/flood', {
          policy: 'public',
          maxResponseBytes: 1024,
          fetchImpl: over.fetchImpl,
          resolveHost: resolvePublic,
        }),
      ).rejects.toBeInstanceOf(OutboundRefused);

      const exact = scriptedFetch([new Response('x'.repeat(1024))]);
      const res = await pinnedRequest('https://eta.example.test/exact', {
        policy: 'public',
        maxResponseBytes: 1024,
        fetchImpl: exact.fetchImpl,
        resolveHost: resolvePublic,
      });
      expect(res.body).toHaveLength(1024);
    });

    it('refuses an over-cap exchange (NTLM) answer', async () => {
      await expect(
        pinnedRequest(
          'http://nav.example.test/OData',
          { policy: 'lan', maxResponseBytes: 8, resolveHost: async () => ['192.168.1.20'] },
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
      const res = await pinnedRequest(
        'http://nav.example.test:7048/OData',
        { policy: 'lan', resolveHost: async () => ['192.168.1.20'], keepAliveSingleSocket: true },
        exchange,
      );
      expect(res.text).toBe('ntlm done');
      expect(seenUrl!.toString()).toBe('http://nav.example.test:7048/OData');
      expect(seenAgent).toBeInstanceOf(HttpAgent);
      expect(seenAgent!.maxSockets).toBe(1);
    });

    it('gives an https exchange an https agent', async () => {
      let seenAgent: HttpAgent | HttpsAgent | null = null;
      await pinnedRequest(
        'https://eta.example.test/',
        { policy: 'public', resolveHost: resolvePublic },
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
      const res = await pinnedRequest(
        'https://eta.example.test/start',
        { policy: 'public', fetchImpl, resolveHost: resolvePublic },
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
        pinnedRequest('http://nav.example.test/', { policy: 'lan', resolveHost: async () => ['192.168.1.20'] }, async () => {
          throw new Error('NTLM handshake failed');
        }),
      ).rejects.toThrow('NTLM handshake failed');
    });

    it('never runs the exchange when judging refuses the address', async () => {
      let exchanges = 0;
      await expect(
        pinnedRequest(
          'http://evil.example.test/',
          { policy: 'lan', resolveHost: async () => ['169.254.169.254'] },
          async () => {
            exchanges += 1;
            return { status: 200, ok: true, headers: {}, text: '', body: Buffer.alloc(0) };
          },
        ),
      ).rejects.toBeInstanceOf(OutboundRefused);
      expect(exchanges).toBe(0);
    });
  });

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
      const res = await pinnedRequest(`http://nav.example.test:${port}/submit`, {
        policy: 'lan',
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
      const res = await pinnedRequest(`http://nav.example.test:${port}/`, {
        policy: 'lan',
        resolveHost: async () => ['127.0.0.1'],
      });
      expect(res).toMatchObject({ status: 503, ok: false, text: 'erp down' });
    });

    it('rejects when the judged address refuses the connection', async () => {
      const port = await listen();
      await new Promise<void>((resolve) => server!.close(() => resolve()));
      server = null;
      await expect(
        pinnedRequest(`http://nav.example.test:${port}/`, {
          policy: 'lan',
          resolveHost: async () => ['127.0.0.1'],
        }),
      ).rejects.toMatchObject({ code: 'ECONNREFUSED' });
    });

    it('rejects an https request pinned to a plain-http endpoint (TLS handshake)', async () => {
      const port = await listen();
      await expect(
        pinnedRequest(`https://nav.example.test:${port}/`, {
          policy: 'lan',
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
      const pending = pinnedRequest(`http://nav.example.test:${port}/hang`, {
        policy: 'lan',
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
