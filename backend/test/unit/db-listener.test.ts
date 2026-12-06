import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DbListener, type NotifyClient } from '../../src/infrastructure/realtime/db-listener.js';

type Handler = (arg: unknown) => void;

/** A fake pg-like client. `failConnect` makes its connect() reject, as a dropped database would. */
class FakeClient implements NotifyClient {
  readonly handlers = new Map<string, Handler[]>();
  readonly queries: string[] = [];
  ended = false;
  constructor(private readonly failConnect: boolean) {}
  on(event: 'notification', fn: (msg: { payload?: string }) => void): unknown;
  on(event: 'error', fn: (err: unknown) => void): unknown;
  on(event: string, fn: (arg: never) => void): unknown {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), fn as unknown as Handler]);
    return this;
  }
  emit(event: string, arg?: unknown): void {
    for (const fn of this.handlers.get(event) ?? []) fn(arg);
  }
  async connect(): Promise<void> {
    if (this.failConnect) throw new Error('connection refused');
  }
  async query(sql: string): Promise<unknown> {
    this.queries.push(sql);
    return {};
  }
  async end(): Promise<void> {
    this.ended = true;
  }
}

function setup(plan: boolean[]) {
  // plan[i] says whether the i-th created client fails to connect (defaults to success after the plan runs out).
  const clients: FakeClient[] = [];
  const notifications: Array<string | undefined> = [];
  const states: boolean[] = [];
  let reconnects = 0;
  const logs: string[] = [];
  const listener = new DbListener({
    createClient: () => {
      const c = new FakeClient(plan[clients.length] ?? false);
      clients.push(c);
      return c;
    },
    channel: 'flow_realtime',
    retryMinMs: 100,
    retryMaxMs: 800,
    onNotification: (payload) => notifications.push(payload),
    onReconnected: () => {
      reconnects += 1;
    },
    onStateChange: (connected) => states.push(connected),
    log: { info: (m) => logs.push(m), warn: (_d, m) => logs.push(m) },
    random: () => 0,
  });
  return { listener, clients, notifications, states, reconnects: () => reconnects, logs };
}

describe('DbListener', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('LISTENs on the channel and forwards notifications', async () => {
    const t = setup([]);
    await t.listener.start();
    expect(t.listener.connected).toBe(true);
    expect(t.clients[0]!.queries).toEqual(['LISTEN flow_realtime']);
    t.clients[0]!.emit('notification', { payload: '{"userIds":["a"]}' });
    expect(t.notifications).toEqual(['{"userIds":["a"]}']);
    expect(t.states).toEqual([true]);
  });

  it('does not report a reconnect on the first connect', async () => {
    const t = setup([]);
    await t.listener.start();
    expect(t.reconnects()).toBe(0);
  });

  it('reconnects after a dropped connection and reports the reconnect once', async () => {
    const t = setup([]);
    await t.listener.start();
    t.clients[0]!.emit('error', new Error('terminated'));
    expect(t.listener.connected).toBe(false);
    expect(t.states).toEqual([true, false]);
    await vi.advanceTimersByTimeAsync(50);
    expect(t.clients.length).toBe(2);
    expect(t.listener.connected).toBe(true);
    expect(t.reconnects()).toBe(1);
    expect(t.states).toEqual([true, false, true]);
  });

  it('keeps one retry chain when an old connection reports a late error (R3)', async () => {
    const t = setup([]);
    await t.listener.start();
    const first = t.clients[0]!;
    first.emit('error', new Error('terminated'));
    await vi.advanceTimersByTimeAsync(50);
    expect(t.clients.length).toBe(2);
    // The old connection reports again after the new one is up: it must not start another retry.
    first.emit('error', new Error('late'));
    await vi.advanceTimersByTimeAsync(5000);
    expect(t.clients.length).toBe(2);
    expect(t.listener.connected).toBe(true);
  });

  it('backs off exponentially up to the cap while the database is down', async () => {
    const t = setup([true, true, true, true, true]);
    await t.listener.start();
    expect(t.clients.length).toBe(1);
    // With random() = 0 the waits are half of the exponential step: 50, 100, 200, 400, 400 ms.
    const waits = [50, 100, 200, 400, 400];
    for (const [i, wait] of waits.entries()) {
      await vi.advanceTimersByTimeAsync(wait - 1);
      expect(t.clients.length).toBe(i + 1);
      expect(t.listener.connected).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(t.clients.length).toBe(i + 2);
    }
    // The sixth attempt is the first that connects. Failed attempts are not reconnects.
    expect(t.listener.connected).toBe(true);
    expect(t.reconnects()).toBe(0);
  });

  it('delayFor stays within the bounds and applies equal jitter', () => {
    const plain = setup([]).listener;
    // Equal jitter: the wait is between half and the full exponential step.
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const exp = Math.min(800, 100 * 2 ** Math.min(attempt, 30));
      const d = plain.delayFor(attempt);
      expect(d).toBeGreaterThanOrEqual(Math.round(exp / 2));
      expect(d).toBeLessThanOrEqual(exp);
      expect(d).toBeLessThanOrEqual(800);
    }
  });

  it('stop() prevents any further attempts and closes the open connection', async () => {
    const t = setup([]);
    await t.listener.start();
    await t.listener.stop();
    expect(t.clients[0]!.ended).toBe(true);
    expect(t.listener.connected).toBe(false);
    t.clients[0]!.emit('error', new Error('after stop'));
    await vi.advanceTimersByTimeAsync(5000);
    expect(t.clients.length).toBe(1);
  });

  it('stop() during a pending retry cancels it', async () => {
    const t = setup([true]);
    await t.listener.start();
    await t.listener.stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(t.clients.length).toBe(1);
  });

  it('rejects an inverted retry range', () => {
    expect(() => new DbListener({
      createClient: () => new FakeClient(false),
      channel: 'flow_realtime',
      retryMinMs: 500,
      retryMaxMs: 100,
      onNotification: () => undefined,
      onReconnected: () => undefined,
      log: { info: () => undefined, warn: () => undefined },
    })).toThrow();
  });
});
