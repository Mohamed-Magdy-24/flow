import { describe, expect, it } from 'vitest';
import { AutomationActionHandlers } from '../../../src/application/automation-action-handlers.js';
import { approvingGate } from '../../fixtures/approved-destination.js';
import { actionConfigSchema } from '../../../src/domain/automation-definition.js';
import { listen } from './integration-endpoint-address-judge.js';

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
      destinations: approvingGate,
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
