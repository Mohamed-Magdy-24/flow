import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { endpointInput } from '../../src/application/integration-service.js';
import { HttpIntegrationTransport } from '../../src/infrastructure/integrations/http-integration-transport.js';
import { AutomationActionHandlers } from '../../src/application/automation-action-handlers.js';
import { ODataSourceService, sourceInput } from '../../src/application/odata-source-service.js';
import { actionConfigSchema } from '../../src/domain/automation-definition.js';
import { OutboundRefused } from '../../src/shared/pinned-outbound.js';

/**
 * The service callers of the pinned outbound transport: an integration
 * endpoint attempt, an automation webhook step, and an OData source call.
 * Each may legitimately point at the LAN, so the LAN policy applies — but a
 * metadata address is refused however it is reached (directly or by
 * redirect), a credential never crosses origins on a redirect, and every
 * outcome is recorded in the shape the caller already promised.
 */

interface Seen {
  method: string;
  url: string;
  headers: IncomingMessage['headers'];
  body: string;
}

const servers: Server[] = [];
afterEach(async () => {
  while (servers.length > 0) {
    const server = servers.pop() as Server;
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

async function listen(handler: (seen: Seen, res: ServerResponse) => void): Promise<{ base: string; seen: Seen[] }> {
  const seen: Seen[] = [];
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const recorded: Seen = {
        method: req.method ?? '',
        url: req.url ?? '',
        headers: req.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      };
      seen.push(recorded);
      handler(recorded, res);
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, seen };
}

describe('the integration endpoint address judge', () => {
  it('accepts a LAN endpoint and a public one, with the documented defaults', () => {
    const lan = endpointInput.parse({ direction: 'outbound', url: 'http://192.168.1.20:8080/hook' });
    expect(lan).toMatchObject({ method: 'POST', headers: {}, timeoutMs: 10_000 });
    expect(endpointInput.safeParse({ direction: 'outbound', url: 'https://hooks.example.com/flow' }).success).toBe(true);
    expect(endpointInput.safeParse({ direction: 'outbound', url: 'http://nav:7048/hook' }).success).toBe(true);
  });

  it('accepts an inbound endpoint with no address at all', () => {
    expect(endpointInput.safeParse({ direction: 'inbound', url: null }).success).toBe(true);
    expect(endpointInput.safeParse({ direction: 'inbound' }).success).toBe(true);
  });

  it.each([
    'http://169.254.169.254/latest/meta-data/',
    'http://0xA9FEA9FE/latest/meta-data/',
    'http://metadata.google.internal/computeMetadata/v1/',
    'http://[fd00:ec2::254]/latest/meta-data/',
    'http://100.100.100.200/latest/meta-data/',
  ])('refuses the metadata endpoint %s at save time', (url) => {
    const parsed = endpointInput.safeParse({ direction: 'outbound', url });
    expect(parsed.success).toBe(false);
    if (!parsed.success) expect(parsed.error.issues.map((i) => i.message).join(' ')).toContain('metadata');
  });

  it('refuses non-http schemes and credentials embedded in the address', () => {
    const ftp = endpointInput.safeParse({ direction: 'outbound', url: 'ftp://files.example.com/hook' });
    expect(ftp.success).toBe(false);
    if (!ftp.success) expect(ftp.error.issues.map((i) => i.message).join(' ')).toContain('http:// or https://');

    const credentialed = endpointInput.safeParse({ direction: 'outbound', url: 'https://user:secret@hooks.example.com/flow' });
    expect(credentialed.success).toBe(false);
    if (!credentialed.success) expect(credentialed.error.issues.map((i) => i.message).join(' ')).toContain('secret has its own field');
  });

  it('refuses an address that is not a URL', () => {
    expect(endpointInput.safeParse({ direction: 'outbound', url: 'not a url' }).success).toBe(false);
    expect(endpointInput.safeParse({ direction: 'outbound', url: '' }).success).toBe(false);
  });
});

describe('one integration endpoint attempt', () => {
  type Attempt = (input: {
    url: string;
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
    method: 'POST',
    headers: {},
    timeoutMs: 5_000,
    secretCipher: 'sealed',
    body: { paper: 'PR-1' },
    ...over,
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

  it('keeps the credential on a same-origin redirect and drops it across origins', async () => {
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

    await expect(attempt(input(`${home.base}/away`))).resolves.toMatchObject({ ok: true, text: 'elsewhere' });
    expect(elsewhere.seen[0]?.headers.authorization).toBeUndefined();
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

describe('an automation webhook step over pinned outbound', () => {
  interface AttemptRow {
    outcome: string;
    responseStatus: number | null;
    responseBody: string | null;
    error: string | null;
    reasonCode: string | null;
    droppedFields: string[];
    request: { method: string; url: string; body: unknown };
  }
  type CallWebhook = (
    args: { run: unknown; step: { id: string; idempotencyKey: string }; context: unknown },
    config: unknown,
  ) => Promise<{ kind: string; output: Record<string, unknown> }>;

  const engineWith = (options: { fetchImpl?: typeof fetch; secret?: string | null } = {}) => {
    const attempts: AttemptRow[] = [];
    const engine = new AutomationActionHandlers({
      pool: {},
      repo: {
        recordAttempt: async (_pool: unknown, row: AttemptRow) => {
          attempts.push(row);
        },
      },
      secrets: { open: () => options.secret ?? null },
      config: { httpTimeoutMs: 5_000 },
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    } as never);
    const callWebhook = (engine as unknown as { callWebhook: CallWebhook }).callWebhook.bind(engine);
    return { callWebhook, attempts };
  };

  const args = {
    run: {},
    step: { id: 'step-1', idempotencyKey: 'idem-1' },
    context: { paper: { number: 'PR-1', amount: null } },
  };
  const configFor = (url: string, over: Record<string, unknown> = {}) =>
    actionConfigSchema.parse({
      action: 'webhook',
      url,
      body: '{"number":"{{paper.number}}","amount":"{{paper.amount}}"}',
      ...over,
    });

  const scripted = (script: readonly (Response | Error)[]) => {
    const calls: { url: string; method: string; headers: Record<string, string>; body: string | undefined }[] = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      calls.push({
        url: String(input),
        method: init?.method ?? 'GET',
        headers: { ...((init?.headers ?? {}) as Record<string, string>) },
        body: init?.body === undefined ? undefined : String(init.body),
      });
      const next = script[calls.length - 1];
      if (next === undefined) throw new Error(`scripted: no answer for call ${calls.length}`);
      if (next instanceof Error) throw next;
      return next;
    };
    return { fetchImpl, calls };
  };

  it('sends the rendered body with the secret and idempotency key, and records success', async () => {
    const { fetchImpl, calls } = scripted([new Response('{"ok":true}', { status: 200 })]);
    const { callWebhook, attempts } = engineWith({ fetchImpl, secret: 'webhook-secret' });
    const result = await callWebhook(args, configFor('http://127.0.0.1:9/hook', { headers: { 'x-source': 'flow' } }));
    expect(result).toEqual({ kind: 'continue', output: { status: 200, url: 'http://127.0.0.1:9/hook' } });
    expect(calls[0]?.headers).toEqual({
      'content-type': 'application/json',
      'x-source': 'flow',
      'idempotency-key': 'idem-1',
      authorization: 'Bearer webhook-secret',
    });
    // The hidden amount leaves the body, and the attempt row says it was dropped.
    expect(JSON.parse(calls[0]?.body ?? '{}')).toEqual({ number: 'PR-1' });
    expect(attempts).toHaveLength(1);
    expect(attempts[0]).toMatchObject({
      outcome: 'succeeded',
      responseStatus: 200,
      responseBody: '{"ok":true}',
      error: null,
      reasonCode: null,
      droppedFields: ['amount'],
    });
  });

  it('sends no credential when none is sealed, and honours the configured method and headers', async () => {
    const { fetchImpl, calls } = scripted([new Response(null, { status: 204 })]);
    const { callWebhook, attempts } = engineWith({ fetchImpl });
    await callWebhook(args, configFor('http://127.0.0.1:9/hook', { method: 'PUT', headers: { 'content-type': 'text/plain' } }));
    expect(calls[0]?.method).toBe('PUT');
    expect(calls[0]?.headers.authorization).toBeUndefined();
    expect(calls[0]?.headers['content-type']).toBe('text/plain');
    expect(attempts[0]).toMatchObject({ outcome: 'succeeded', responseStatus: 204 });
  });

  it.each([
    [404, 'refused', false],
    [503, 'failed', true],
  ])('records an HTTP %i answer as %s and fails the step (retryable: %s)', async (status, outcome, retryable) => {
    const { fetchImpl } = scripted([new Response('no', { status })]);
    const { callWebhook, attempts } = engineWith({ fetchImpl, secret: 'webhook-secret' });
    await expect(callWebhook(args, configFor('http://127.0.0.1:9/hook'))).rejects.toMatchObject({
      reasonCode: 'outbound_http_error',
      retryable,
      message: `HTTP ${status}: no`,
    });
    expect(attempts[0]).toMatchObject({
      outcome,
      responseStatus: status,
      responseBody: 'no',
      error: `HTTP ${status}`,
      reasonCode: 'outbound_http_error',
    });
  });

  it('records a transport failure as a retryable network error', async () => {
    const { fetchImpl } = scripted([new Error('connect ECONNREFUSED')]);
    const { callWebhook, attempts } = engineWith({ fetchImpl });
    await expect(callWebhook(args, configFor('http://127.0.0.1:9/hook'))).rejects.toMatchObject({
      reasonCode: 'outbound_network_error',
      retryable: true,
      message: 'connect ECONNREFUSED',
    });
    expect(attempts[0]).toMatchObject({
      outcome: 'failed',
      responseStatus: null,
      responseBody: null,
      error: 'connect ECONNREFUSED',
      reasonCode: 'outbound_network_error',
    });
  });

  it('never dials a metadata address, and records the refusal', async () => {
    const { fetchImpl, calls } = scripted([new Response('never')]);
    const { callWebhook, attempts } = engineWith({ fetchImpl, secret: 'webhook-secret' });
    await expect(callWebhook(args, configFor('http://169.254.169.254/latest/meta-data/'))).rejects.toMatchObject({
      reasonCode: 'outbound_network_error',
      retryable: true,
    });
    expect(calls).toHaveLength(0);
    expect(attempts[0]?.outcome).toBe('failed');
    expect(attempts[0]?.error).toContain('metadata');
  });

  it('drops the credential across a redirect origin and refuses a metadata redirect', async () => {
    const across = scripted([
      new Response(null, { status: 307, headers: { location: 'http://127.0.0.1:10/hook' } }),
      new Response('landed', { status: 200 }),
    ]);
    const first = engineWith({ fetchImpl: across.fetchImpl, secret: 'webhook-secret' });
    await first.callWebhook(args, configFor('http://127.0.0.1:9/hook'));
    expect(across.calls[0]?.headers.authorization).toBe('Bearer webhook-secret');
    expect(across.calls[1]?.headers.authorization).toBeUndefined();
    // Custom headers do not cross origins either: a header name cannot prove
    // it carries no secret, so only the safe allowlist survives a redirect.
    expect(across.calls[1]?.headers['idempotency-key']).toBeUndefined();
    expect(across.calls[1]?.body).toBeUndefined();

    const metadata = scripted([
      new Response(null, { status: 307, headers: { location: 'http://169.254.169.254/latest/meta-data/' } }),
      new Response('never'),
    ]);
    const second = engineWith({ fetchImpl: metadata.fetchImpl, secret: 'webhook-secret' });
    await expect(second.callWebhook(args, configFor('http://127.0.0.1:9/hook'))).rejects.toMatchObject({
      reasonCode: 'outbound_network_error',
    });
    expect(metadata.calls).toHaveLength(1);
    expect(second.attempts[0]?.error).toContain('metadata');
  });

  it('records a timeout under its own reason code', async () => {
    const fetchImpl: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('The operation was aborted')));
      });
    const { callWebhook, attempts } = engineWith({ fetchImpl });
    await expect(callWebhook(args, configFor('http://127.0.0.1:9/hook', { timeoutMs: 50 }))).rejects.toMatchObject({
      reasonCode: 'outbound_timeout',
      retryable: true,
    });
    expect(attempts[0]).toMatchObject({ outcome: 'timeout', reasonCode: 'outbound_timeout', responseStatus: null });
  });

  it('calls a real LAN endpoint when no seam is injected', async () => {
    const { base, seen } = await listen((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"received":true}');
    });
    const { callWebhook, attempts } = engineWith({ secret: 'webhook-secret' });
    const result = await callWebhook(args, configFor(`${base}/hook`));
    expect(result.output).toEqual({ status: 200, url: `${base}/hook` });
    expect(seen[0]?.headers.authorization).toBe('Bearer webhook-secret');
    expect(seen[0]?.headers['idempotency-key']).toBe('idem-1');
    expect(attempts[0]?.outcome).toBe('succeeded');
  });
});

describe('an OData source call over pinned outbound', () => {
  type CallSource = (
    url: string,
    init: { method?: string; headers: Record<string, string>; body?: string },
    signal: AbortSignal,
    source?: Record<string, unknown>,
  ) => Promise<{ status: number; headers: Record<string, string>; text: string }>;

  const serviceWith = (net: { resolveHost?: (h: string) => Promise<readonly string[]>; fetchImpl?: typeof fetch }) => {
    const service = new ODataSourceService(
      {} as never,
      {} as never,
      { available: true, open: (cipher: string | null) => (cipher ? 'the-secret' : null), seal: () => 'sealed' } as never,
      {} as never,
      net,
    );
    const callSource = (service as unknown as { callSource: CallSource }).callSource.bind(service);
    const headersFor = (
      service as unknown as { headersFor: (source: Record<string, unknown>) => Record<string, string> }
    ).headersFor.bind(service);
    return { service, callSource, headersFor };
  };
  const signal = () => new AbortController().signal;

  it('defaults to GET without a body, and lower-cases the answer headers', async () => {
    const calls: { url: string; method: string; body: string | undefined }[] = [];
    const { callSource } = serviceWith({
      resolveHost: async () => ['203.0.113.10'],
      fetchImpl: (async (url: string, init: { method: string; body?: string }) => {
        calls.push({ url, method: init.method, body: init.body });
        return new Response('{"value":[]}', { status: 200, headers: { 'X-Receipt': 'abc' } });
      }) as typeof fetch,
    });
    const answer = await callSource('https://erp.example.com/OData/Invoices', { headers: { accept: 'application/json' } }, signal());
    expect(answer).toMatchObject({ status: 200, text: '{"value":[]}' });
    expect(answer.headers['x-receipt']).toBe('abc');
    expect(calls).toEqual([{ url: 'https://erp.example.com/OData/Invoices', method: 'GET', body: undefined }]);
  });

  it('carries a POST body, and needs no resolver for an address literal', async () => {
    const calls: { method: string; body: string | undefined }[] = [];
    const { callSource } = serviceWith({
      fetchImpl: (async (_url: string, init: { method: string; body?: string }) => {
        calls.push({ method: init.method, body: init.body });
        return new Response('{}', { status: 201 });
      }) as typeof fetch,
    });
    const answer = await callSource(
      'http://192.168.1.20:7048/OData/Invoices',
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"No":"1"}' },
      signal(),
    );
    expect(answer.status).toBe(201);
    expect(calls).toEqual([{ method: 'POST', body: '{"No":"1"}' }]);
  });

  it('dials the judged LAN address on the real transport, keeping the hostname', async () => {
    const { base, seen } = await listen((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"value":[]}');
    });
    const port = new URL(base).port;
    const { callSource } = serviceWith({ resolveHost: async () => ['127.0.0.1'] });
    const answer = await callSource(`http://nav.example.test:${port}/OData/Invoices`, { headers: {} }, signal());
    expect(answer.status).toBe(200);
    expect(seen[0]?.headers.host).toBe(`nav.example.test:${port}`);
  });

  it('turns a policy refusal into a plain error the caller can record', async () => {
    let fetched = false;
    const { callSource } = serviceWith({
      resolveHost: async () => ['169.254.169.254'],
      fetchImpl: (async () => {
        fetched = true;
        return new Response('{}');
      }) as typeof fetch,
    });
    const failure = await callSource('https://erp.example.com/OData', { headers: {} }, signal()).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(OutboundRefused);
    expect((failure as Error).message).toContain('no source may point at');
    expect(fetched).toBe(false);
  });

  it('rethrows a transport failure untouched', async () => {
    const boom = new Error('connect ETIMEDOUT');
    const { callSource } = serviceWith({
      resolveHost: async () => ['203.0.113.10'],
      fetchImpl: (async () => {
        throw boom;
      }) as typeof fetch,
    });
    await expect(callSource('https://erp.example.com/OData', { headers: {} }, signal())).rejects.toBe(boom);
  });

  /** A type-2 NTLM challenge the client can parse, as in ntlm.test.ts. */
  const type2Challenge = (): string => {
    const targetInfo = Buffer.concat([
      Buffer.from([2, 0, 12, 0]),
      Buffer.from('FACTORY', 'utf16le').subarray(0, 12),
      Buffer.from([0, 0, 0, 0]),
    ]);
    const type2 = Buffer.alloc(48 + targetInfo.length);
    Buffer.from('NTLMSSP\0', 'latin1').copy(type2, 0);
    type2.writeUInt32LE(2, 8);
    type2.writeUInt32LE(0x00800205, 20);
    Buffer.from('0123456789abcdef', 'hex').copy(type2, 24);
    type2.writeUInt16LE(targetInfo.length, 40);
    type2.writeUInt16LE(targetInfo.length, 42);
    type2.writeUInt32LE(48, 44);
    targetInfo.copy(type2, 48);
    return type2.toString('base64');
  };
  const ntlmSource = { auth_mode: 'ntlm', auth_username: 'nav.user', auth_domain: 'FACTORY', secret_cipher: 'sealed' };
  const ntlmTypeOf = (seen: Seen): number => {
    const token = Buffer.from(String(seen.headers.authorization ?? '').replace(/^NTLM /, ''), 'base64');
    return token.length >= 12 ? token.readUInt32LE(8) : 0;
  };

  it('returns a 401 without an NTLM challenge as the real answer, after one negotiate', async () => {
    const { base, seen } = await listen((_req, res) => {
      res.writeHead(401, { 'www-authenticate': 'Basic realm="NAV"' });
      res.end('sign in');
    });
    const { callSource } = serviceWith({});
    const answer = await callSource(`${base}/OData/Invoices`, { headers: {} }, signal(), ntlmSource);
    expect(answer).toMatchObject({ status: 401, text: 'sign in' });
    expect(seen).toHaveLength(1);
    expect(ntlmTypeOf(seen[0] as Seen)).toBe(1);
  });

  it('authenticates on the same connection, carrying the body both times', async () => {
    const { base, seen } = await listen((req, res) => {
      if (ntlmTypeOf(req) === 1) {
        res.writeHead(401, { 'www-authenticate': `NTLM ${type2Challenge()}` });
        res.end();
        return;
      }
      res.writeHead(201, { 'set-cookie': ['a=1', 'b=2'] });
      res.end('{"No":"1"}');
    });
    const { callSource } = serviceWith({});
    const answer = await callSource(
      `${base}/OData/Invoices`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"No":"1"}' },
      signal(),
      ntlmSource,
    );
    expect(answer).toMatchObject({ status: 201, text: '{"No":"1"}' });
    expect(answer.headers['set-cookie']).toBe('a=1, b=2');
    expect(seen.map(ntlmTypeOf)).toEqual([1, 3]);
    expect(seen.map((s) => s.body)).toEqual(['{"No":"1"}', '{"No":"1"}']);
  });

  it('continues a redirect after the NTLM exchange as a plain request without the credential', async () => {
    const { base, seen } = await listen((req, res) => {
      if (req.url === '/OData/Invoices') {
        res.writeHead(302, { location: '/OData/Landed' });
        res.end();
        return;
      }
      res.writeHead(200);
      res.end('landed');
    });
    const { callSource } = serviceWith({});
    const answer = await callSource(`${base}/OData/Invoices`, { headers: { accept: 'application/json' } }, signal(), ntlmSource);
    expect(answer).toMatchObject({ status: 200, text: 'landed' });
    expect(seen).toHaveLength(2);
    expect(ntlmTypeOf(seen[0] as Seen)).toBe(1);
    expect(seen[1]?.headers.authorization).toBeUndefined();
    expect(seen[1]?.headers.accept).toBe('application/json');
  });

  it('does not negotiate NTLM when a fetch seam or an authorization header is already present', async () => {
    const seamCalls: Record<string, string>[] = [];
    const seamed = serviceWith({
      resolveHost: async () => ['203.0.113.10'],
      fetchImpl: (async (_url: string, init: { headers: Record<string, string> }) => {
        seamCalls.push(init.headers);
        return new Response('{}', { status: 200 });
      }) as typeof fetch,
    });
    await seamed.callSource('https://erp.example.com/OData', { headers: {} }, signal(), ntlmSource);
    expect(seamCalls).toEqual([{}]);

    const { base, seen } = await listen((_req, res) => {
      res.writeHead(200);
      res.end('{}');
    });
    const plain = serviceWith({});
    await plain.callSource(`${base}/OData`, { headers: { authorization: 'Bearer already' } }, signal(), ntlmSource);
    expect(seen).toHaveLength(1);
    expect(seen[0]?.headers.authorization).toBe('Bearer already');
  });

  it('does not negotiate NTLM without a sealed secret', async () => {
    const { base, seen } = await listen((_req, res) => {
      res.writeHead(401);
      res.end('who are you');
    });
    const { callSource } = serviceWith({});
    const answer = await callSource(`${base}/OData`, { headers: {} }, signal(), { ...ntlmSource, secret_cipher: null });
    expect(answer.status).toBe(401);
    expect(seen[0]?.headers.authorization).toBeUndefined();
  });

  it('fails an https NTLM call pinned to a plain-http endpoint', async () => {
    const { base } = await listen((_req, res) => res.end('{}'));
    const { callSource } = serviceWith({});
    await expect(callSource(base.replace('http:', 'https:') + '/OData', { headers: {} }, signal(), ntlmSource)).rejects.toThrow();
  });

  it('builds the credential header from the auth mode, dropping any configured authorization', () => {
    const { headersFor } = serviceWith({});
    const base = { headers: { Authorization: 'Bearer stale', 'x-tenant': 'factory' }, secret_cipher: 'sealed' };
    expect(headersFor({ ...base, auth_mode: 'bearer' })).toEqual({
      accept: 'application/json',
      'x-tenant': 'factory',
      authorization: 'Bearer the-secret',
    });
    expect(headersFor({ ...base, auth_mode: 'basic', auth_username: 'nav.user' }).authorization).toBe(
      `Basic ${Buffer.from('nav.user:the-secret', 'utf8').toString('base64')}`,
    );
    expect(headersFor({ ...base, auth_mode: 'ntlm', auth_username: 'nav.user' }).authorization).toBeUndefined();
    expect(headersFor({ ...base, auth_mode: 'none' }).authorization).toBeUndefined();
    // A source saved before auth modes existed: a sealed secret means bearer.
    expect(headersFor({ ...base }).authorization).toBe('Bearer the-secret');
    expect(headersFor({ headers: null, secret_cipher: null })).toEqual({ accept: 'application/json' });
    expect(headersFor({ auth_mode: 'bearer', secret_cipher: null }).authorization).toBeUndefined();
    expect(headersFor({ auth_mode: 'basic', auth_username: 'nav.user', secret_cipher: null }).authorization).toBeUndefined();
    expect(headersFor({ auth_mode: 'something-else', secret_cipher: null }).authorization).toBeUndefined();
  });

  it('judges a saved source again at the service boundary, before any database work', async () => {
    const service = new ODataSourceService(
      {} as never,
      {} as never,
      { available: false, open: () => null, seal: () => 'sealed' } as never,
      { assertOwnerOf: async () => undefined } as never,
      {},
    );
    const add = (input: Record<string, unknown>) =>
      service.add({} as never, 'integration-1', input as never);
    const base = { kind: 'odata', name: 'NAV', entitySet: 'Purchase_Invoice', top: 10, keyField: 'id', headers: {} };

    // A caller that skipped the input schema still cannot save a metadata address.
    await expect(add({ ...base, serviceUrl: 'http://169.254.169.254/' })).rejects.toMatchObject({
      fields: { serviceUrl: 'blocked' },
    });
    // A password over plain http to a public address is refused; on the LAN it is
    // warned about instead, so the refusal that lands is the missing secret key.
    await expect(
      add({ ...base, serviceUrl: 'http://erp.example.com/OData', authMode: 'basic', authUsername: 'nav.user', secret: 'key' }),
    ).rejects.toMatchObject({ fields: { serviceUrl: 'insecure_auth' } });
    await expect(
      add({ ...base, serviceUrl: 'http://nav:7048/OData', authMode: 'ntlm', authUsername: 'nav.user', secret: 'pw' }),
    ).rejects.toMatchObject({ fields: { secret: 'no_key' } });
    await expect(
      add({ ...base, serviceUrl: 'https://erp.example.com/OData', authMode: 'basic', authUsername: 'nav.user', secret: 'key' }),
    ).rejects.toMatchObject({ fields: { secret: 'no_key' } });
    // No auth mode named: a secret alone means bearer, and still needs the key.
    await expect(add({ ...base, serviceUrl: 'https://erp.example.com/OData', secret: 'token' })).rejects.toMatchObject({
      fields: { secret: 'no_key' },
    });
  });

  it('judges the source input schema: address, username and secret together', () => {
    const base = { name: 'NAV', entitySet: 'Purchase_Invoice', serviceUrl: 'http://nav:7048/OData' };
    expect(sourceInput.safeParse({ ...base, authMode: 'none' }).success).toBe(true);
    expect(sourceInput.safeParse({ ...base, authMode: 'bearer', secret: 'token' }).success).toBe(true);
    expect(sourceInput.safeParse({ ...base, authMode: 'basic', authUsername: 'nav.user', secret: 'key' }).success).toBe(true);
    expect(sourceInput.safeParse({ ...base, authMode: 'ntlm', authUsername: 'nav.user', secret: 'pw' }).success).toBe(true);

    const noUsername = sourceInput.safeParse({ ...base, authMode: 'basic', secret: 'key' });
    expect(noUsername.success).toBe(false);
    if (!noUsername.success) expect(noUsername.error.issues[0]?.path).toEqual(['authUsername']);

    const noSecret = sourceInput.safeParse({ ...base, authMode: 'ntlm', authUsername: 'nav.user' });
    expect(noSecret.success).toBe(false);
    if (!noSecret.success) expect(noSecret.error.issues[0]?.path).toEqual(['secret']);

    expect(sourceInput.safeParse({ ...base, serviceUrl: 'http://169.254.169.254/' }).success).toBe(false);
    expect(sourceInput.safeParse({ ...base, serviceUrl: 'http://user:secret@nav:7048/OData' }).success).toBe(false);
    expect(sourceInput.safeParse({ ...base, serviceUrl: 'ftp://nav/OData' }).success).toBe(false);
  });
});
