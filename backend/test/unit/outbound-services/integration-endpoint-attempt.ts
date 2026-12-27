import { type Server } from 'node:http';
import { describe, expect, it } from 'vitest';
import { HttpIntegrationTransport } from '../../../src/infrastructure/integrations/http-integration-transport.js';
import { listen, servers } from './integration-endpoint-address-judge.js';
import { testDestination } from '../../fixtures/approved-destination.js';

describe('one integration endpoint attempt', () => {
type Attempt = (input: {
    url: string;
    destination: ReturnType<typeof testDestination>;
    method: string;
    headers: Record<string, string>;
    timeoutMs: number;
    secretCipher: string | null;
    body: unknown;
  }) => Promise<{ ok: boolean; status: number | null; text: string; latencyMs: number; error: string | null }>;
const attemptWith = (open: (cipher: string | null) => string | null): Attempt => {
    // After the SOLID split the attempt itself is the transport port.
    const transport = new HttpIntegrationTransport({ open } as never);
    return transport.attempt.bind(transport) as Attempt;
  };
const attempt = attemptWith((cipher) => (cipher ? 'opened-secret' : null));
const input = (url: string, over: Partial<Parameters<Attempt>[0]> = {}): Parameters<Attempt>[0] => ({
    url,
    destination: testDestination(url),
    method: 'POST',
    headers: {},
    timeoutMs: 5_000,
    secretCipher: 'sealed',
    body: { paper: 'PR-1' },
    ...over,
  });
it.each([
    ['a metadata address', 'http://169.254.169.254/latest/meta-data/'],
    ['a metadata hostname', 'http://metadata.google.internal/computeMetadata/v1/'],
    ['a non-http scheme', 'ftp://files.example.com/hook'],
    ['credentials in the address', 'http://user:secret@127.0.0.1:9/hook'],
  ])('refuses %s without a status, as a failed attempt', async (_label, url) => {
    const result = await attempt(input(url));
    expect(result).toMatchObject({ ok: false, status: null, text: '' });
    expect(result.error).toBeTruthy();
  });
it('sends the opened secret and the configured headers, and reports the answer', async () => {
    const { base, seen } = await listen((_req, res) => {
      res.writeHead(201, { 'content-type': 'application/json' });
      res.end('{"received":true}');
    });
    const result = await attempt(input(`${base}/hook`, { headers: { 'x-source': 'flow' } }));
    expect(result).toMatchObject({ ok: true, status: 201, text: '{"received":true}', error: null });
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    expect(seen[0]?.headers.authorization).toBe('Bearer opened-secret');
    expect(seen[0]?.headers['content-type']).toBe('application/json');
    expect(seen[0]?.headers['x-source']).toBe('flow');
    expect(JSON.parse(seen[0]?.body ?? '{}')).toEqual({ paper: 'PR-1' });
  });
it('sends no credential when none is sealed, and an empty object for no body', async () => {
    const { base, seen } = await listen((_req, res) => {
      res.writeHead(204);
      res.end();
    });
    const result = await attempt(input(`${base}/hook`, { method: 'PUT', secretCipher: null, body: null }));
    expect(result).toMatchObject({ ok: true, status: 204, text: '', error: null });
    expect(seen[0]?.method).toBe('PUT');
    expect(seen[0]?.headers.authorization).toBeUndefined();
    expect(seen[0]?.body).toBe('{}');
  });
it('reports a refusal with its status and a truncated error, keeping the full text', async () => {
    const { base } = await listen((_req, res) => {
      res.writeHead(500, { 'content-type': 'text/plain' });
      res.end('x'.repeat(400));
    });
    const result = await attempt(input(`${base}/hook`));
    expect(result.ok).toBe(false);
    expect(result.status).toBe(500);
    expect(result.text).toHaveLength(400);
    expect(result.error).toBe(`HTTP 500: ${'x'.repeat(300)}`);
  });
it('keeps the credential on a contained redirect and refuses one across origins', async () => {
    const elsewhere = await listen((_req, res) => {
      res.writeHead(200);
      res.end('elsewhere');
    });
    const home = await listen((req, res) => {
      if (req.url === '/same') {
        res.writeHead(307, { location: '/landed' });
        res.end();
      } else if (req.url === '/away') {
        res.writeHead(307, { location: `${elsewhere.base}/landed` });
        res.end();
      } else {
        res.writeHead(200);
        res.end('landed');
      }
    });

    await expect(attempt(input(`${home.base}/same`))).resolves.toMatchObject({ ok: true, text: 'landed' });
    expect(home.seen[1]?.headers.authorization).toBe('Bearer opened-secret');
    expect(JSON.parse(home.seen[1]?.body ?? '{}')).toEqual({ paper: 'PR-1' });

    await expect(attempt(input(`${home.base}/away`))).resolves.toMatchObject({ ok: false, status: null });
    expect(elsewhere.seen).toHaveLength(0);
  });
it('refuses a redirect to a metadata address after one hop', async () => {
    const { base, seen } = await listen((_req, res) => {
      res.writeHead(302, { location: 'http://169.254.169.254/latest/meta-data/' });
      res.end();
    });
    const result = await attempt(input(`${base}/hook`));
    expect(result).toMatchObject({ ok: false, status: null });
    expect(result.error).toContain('metadata');
    expect(seen).toHaveLength(1);
  });
it('reports a refused connection and a timeout as failed attempts, not exceptions', async () => {
    const closed = await listen((_req, res) => res.end());
    const closedBase = closed.base;
    const server = servers.pop() as Server;
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await expect(attempt(input(`${closedBase}/hook`))).resolves.toMatchObject({ ok: false, status: null });

    const hanging = await listen(() => {
      // Never answer: only the attempt timeout can settle this.
    });
    const timedOut = await attempt(input(`${hanging.base}/hang`, { timeoutMs: 100 }));
    expect(timedOut).toMatchObject({ ok: false, status: null });
    expect(timedOut.error).toBeTruthy();
  });
it('reports a secret that cannot be opened, Error or not', async () => {
    const { base, seen } = await listen((_req, res) => res.end('never'));
    const throwingError = attemptWith(() => {
      throw new Error('the seal is broken');
    });
    await expect(throwingError(input(`${base}/hook`))).resolves.toMatchObject({
      ok: false,
      status: null,
      error: 'the seal is broken',
    });
    const throwingText = attemptWith(() => {
      throw 'sealed badly';
    });
    await expect(throwingText(input(`${base}/hook`))).resolves.toMatchObject({
      ok: false,
      status: null,
      error: 'sealed badly',
    });
    expect(seen).toHaveLength(0);
  });
});
