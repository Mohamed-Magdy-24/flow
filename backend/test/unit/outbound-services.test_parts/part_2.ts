import { describe, expect, it } from 'vitest';
import { AutomationActionHandlers } from '../../../src/application/automation-action-handlers.js';
import { actionConfigSchema } from '../../../src/domain/automation-definition.js';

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
});
