import { describe, expect, it } from 'vitest';
import { AlertSink } from '../../src/infrastructure/alerts/alert-sink.js';

function harness(overrides: Partial<ConstructorParameters<typeof AlertSink>[0]> = {}) {
  let clock = 1_000_000;
  const sent: Array<{ url: string; body: string }> = [];
  const sink = new AlertSink({
    webhookUrl: 'https://alerts.example.test/hook',
    thresholds: { server_errors: 3, auth_failures: 2 },
    windowMs: 60_000,
    cooldownMs: 900_000,
    now: () => clock,
    send: async (url, body) => { sent.push({ url, body }); },
    ...overrides,
  });
  return { sink, sent, advance: (ms: number) => { clock += ms; } };
}

describe('AlertSink', () => {
  it('stays quiet below the threshold and alerts once at it', async () => {
    const { sink, sent } = harness();
    sink.record('server_errors');
    sink.record('server_errors');
    expect(sent).toHaveLength(0);
    sink.record('server_errors');
    await Promise.resolve();
    expect(sent).toHaveLength(1);
    expect(JSON.parse(sent[0]!.body)).toMatchObject({ service: 'flow', kind: 'server_errors', count: 3 });
  });

  it('cooldown suppresses repeat alerts during a continuing outage', async () => {
    const { sink, sent, advance } = harness();
    for (let i = 0; i < 9; i++) sink.record('server_errors');
    await Promise.resolve();
    expect(sent).toHaveLength(1);
    advance(900_001);
    for (let i = 0; i < 3; i++) sink.record('server_errors');
    await Promise.resolve();
    expect(sent).toHaveLength(2);
  });

  it('old events fall out of the rolling window', async () => {
    const { sink, sent, advance } = harness();
    sink.record('auth_failures');
    advance(61_000);
    sink.record('auth_failures');
    await Promise.resolve();
    expect(sent).toHaveLength(0);
  });

  it('is a no-op without a webhook and never throws on send failure', async () => {
    const off = harness({ webhookUrl: null });
    for (let i = 0; i < 5; i++) off.sink.record('server_errors');
    expect(off.sent).toHaveLength(0);
    const failing = harness({ send: async () => { throw new Error('down'); } });
    for (let i = 0; i < 3; i++) failing.sink.record('server_errors');
    await Promise.resolve();
  });
});
