import { describe, expect, it } from 'vitest';
import type { WebSocket } from 'ws';
import { RealtimeHub } from '../../src/infrastructure/realtime/hub.js';

/** Just enough of a WebSocket for the hub: send, ping, terminate and event registration. */
class FakeSocket {
  sent: string[] = [];
  pings = 0;
  terminated = false;
  private readonly listeners = new Map<string, Array<() => void>>();
  send(data: string): void {
    this.sent.push(data);
  }
  ping(): void {
    this.pings += 1;
  }
  terminate(): void {
    this.terminated = true;
  }
  on(event: string, fn: () => void): this {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), fn]);
    return this;
  }
  emit(event: string): void {
    for (const fn of this.listeners.get(event) ?? []) fn();
  }
  asWs(): WebSocket {
    return this as unknown as WebSocket;
  }
}

describe('RealtimeHub', () => {
  it('refuses a socket beyond the per-user limit and still accepts other users', () => {
    const hub = new RealtimeHub({ socketsPerUser: 2 });
    expect(hub.add('u1', new FakeSocket().asWs())).toBe(true);
    expect(hub.add('u1', new FakeSocket().asWs())).toBe(true);
    expect(hub.add('u1', new FakeSocket().asWs())).toBe(false);
    expect(hub.add('u2', new FakeSocket().asWs())).toBe(true);
    expect(hub.connectionCount).toBe(3);
  });

  it('frees a slot when a socket is removed', () => {
    const hub = new RealtimeHub({ socketsPerUser: 1 });
    const a = new FakeSocket();
    expect(hub.add('u1', a.asWs())).toBe(true);
    expect(hub.add('u1', new FakeSocket().asWs())).toBe(false);
    hub.remove('u1', a.asWs());
    expect(hub.add('u1', new FakeSocket().asWs())).toBe(true);
  });

  it('publishes only to the listed users, and publishAll reaches everyone', () => {
    const hub = new RealtimeHub({ socketsPerUser: 5 });
    const a = new FakeSocket();
    const b = new FakeSocket();
    hub.add('u1', a.asWs());
    hub.add('u2', b.asWs());
    hub.publish(['u1'], { type: 'invalidate' });
    expect(a.sent).toEqual(['{"type":"invalidate"}']);
    expect(b.sent).toEqual([]);
    hub.publishAll({ type: 'invalidate', resync: true });
    expect(a.sent.length).toBe(2);
    expect(b.sent.length).toBe(1);
  });

  it('terminates a socket that did not answer the previous ping, and keeps one that did', () => {
    const hub = new RealtimeHub({ socketsPerUser: 5 });
    const silent = new FakeSocket();
    const alive = new FakeSocket();
    hub.add('u1', silent.asWs());
    hub.add('u1', alive.asWs());
    hub.heartbeat(); // both were fresh: both are pinged
    expect(silent.pings).toBe(1);
    expect(alive.pings).toBe(1);
    alive.emit('pong');
    hub.heartbeat(); // silent never answered: dropped; alive answered: pinged again
    expect(silent.terminated).toBe(true);
    expect(alive.terminated).toBe(false);
    expect(alive.pings).toBe(2);
    expect(hub.connectionCount).toBe(1);
  });

  it('rejects a non-positive socket limit', () => {
    expect(() => new RealtimeHub({ socketsPerUser: 0 })).toThrow();
  });
});
