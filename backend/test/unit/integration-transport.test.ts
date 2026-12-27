import { describe, expect, it } from 'vitest';
import { HttpIntegrationTransport } from '../../src/infrastructure/integrations/http-integration-transport.js';
import { IntegrationSecret } from '../../src/infrastructure/security/integration-secret.js';
import { testDestination } from '../fixtures/approved-destination.js';

/**
 * The outbound attempt behind the IntegrationTransport port: the sealed secret is opened on the
 * server and sent as the bearer token, and every failure comes back as a result with the real
 * error instead of a throw, so the dispatcher can record and retry it.
 */
describe('the integration transport', () => {
  const secrets = new IntegrationSecret(Buffer.alloc(32, 7));
  const input = {
    // An IP literal: the pinned transport resolves and judges before the fetch seam,
    // so a name that does not resolve would be refused before the fake fetch is reached.
    url: 'https://203.0.113.10/hook',
    destination: testDestination('https://203.0.113.10/hook', { allowPrivate: false }),
    method: 'POST',
    headers: { 'x-source': 'flow' },
    timeoutMs: 5_000,
    secretCipher: secrets.seal('the-endpoint-secret'),
    body: { event: 'document.approved' },
  };

  it('opens the sealed secret into the authorization header and reports a delivered call', async () => {
    let seen: { url: string; init: RequestInit } | null = null;
    const transport = new HttpIntegrationTransport(secrets, async (url, init) => {
      seen = { url: String(url), init: init ?? {} };
      return new Response('accepted', { status: 202 });
    });
    const result = await transport.attempt(input);
    expect(result).toMatchObject({ ok: true, status: 202, text: 'accepted', error: null });
    expect(seen!.url).toBe(input.url);
    expect(seen!.init.method).toBe('POST');
    expect(seen!.init.headers).toMatchObject({
      'content-type': 'application/json',
      'x-source': 'flow',
      authorization: 'Bearer the-endpoint-secret',
    });
    expect(seen!.init.body).toBe(JSON.stringify(input.body));
  });

  it('sends no authorization header when the endpoint has no secret', async () => {
    let headers: Record<string, string> = {};
    const transport = new HttpIntegrationTransport(secrets, async (_url, init) => {
      headers = (init?.headers ?? {}) as Record<string, string>;
      return new Response('', { status: 200 });
    });
    const result = await transport.attempt({ ...input, secretCipher: null });
    expect(result.ok).toBe(true);
    expect(headers.authorization).toBeUndefined();
  });

  it('reports an HTTP refusal with its status and the start of its answer', async () => {
    const transport = new HttpIntegrationTransport(secrets, async () => new Response('no such paper', { status: 422 }));
    const result = await transport.attempt(input);
    expect(result).toMatchObject({ ok: false, status: 422, error: 'HTTP 422: no such paper' });
  });

  it('refuses a metadata endpoint before any call is made', async () => {
    let called = false;
    const transport = new HttpIntegrationTransport(secrets, async () => {
      called = true;
      return new Response('credentials', { status: 200 });
    });
    const result = await transport.attempt({ ...input, url: 'http://169.254.169.254/latest/meta-data/', destination: testDestination('http://169.254.169.254/latest/meta-data/') });
    expect(result.ok).toBe(false);
    expect(result.status).toBeNull();
    expect(called).toBe(false);
  });

  it('reports a network failure as a result, never a throw', async () => {
    const transport = new HttpIntegrationTransport(secrets, async () => {
      throw new Error('connect ECONNREFUSED');
    });
    const result = await transport.attempt(input);
    expect(result).toMatchObject({ ok: false, status: null, text: '', error: 'connect ECONNREFUSED' });
  });
});
