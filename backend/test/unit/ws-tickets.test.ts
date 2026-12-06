import { describe, expect, it } from 'vitest';
import { WsTicketStore } from '../../src/infrastructure/realtime/tickets.js';

const limits = { ttlMs: 30_000, maxPending: 10_000, maxPerUser: 5 };

describe('WsTicketStore', () => {
  it('returns the user once, then nothing', () => {
    const store = new WsTicketStore(limits);
    const { ticket } = store.issue('user-1');
    expect(store.consume(ticket)).toBe('user-1');
    expect(store.consume(ticket)).toBeNull();
  });

  it('expires after 30 seconds', () => {
    let now = 1_000_000;
    const store = new WsTicketStore(limits, () => now);
    const { ticket, expiresInSeconds } = store.issue('user-1');
    expect(expiresInSeconds).toBe(30);
    now += 30_001;
    expect(store.consume(ticket)).toBeNull();
  });

  it('still accepts a ticket just before expiry', () => {
    let now = 1_000_000;
    const store = new WsTicketStore(limits, () => now);
    const { ticket } = store.issue('user-1');
    now += 29_000;
    expect(store.consume(ticket)).toBe('user-1');
  });

  it('issues unguessable, distinct tickets', () => {
    const store = new WsTicketStore({ ...limits, maxPerUser: 50 });
    const seen = new Set(Array.from({ length: 50 }, () => store.issue('u').ticket));
    expect(seen.size).toBe(50);
    for (const t of seen) expect(t.length).toBeGreaterThanOrEqual(43);
  });

  it('rejects unknown tickets', () => {
    expect(new WsTicketStore(limits).consume('not-a-ticket')).toBeNull();
  });

  it('drops expired entries when new tickets are issued', () => {
    let now = 0;
    const store = new WsTicketStore(limits, () => now);
    store.issue('a');
    store.issue('b');
    now = 60_000;
    store.issue('c');
    expect(store.pendingCount).toBe(1);
  });

  it('refuses more tickets for one user than the per-user limit, then frees them as they are used', () => {
    const store = new WsTicketStore({ ...limits, maxPerUser: 2 });
    const first = store.issue('busy').ticket;
    store.issue('busy');
    expect(() => store.issue('busy')).toThrow(/Too many open/);
    expect(store.issue('other').ticket).toBeTruthy();
    expect(store.consume(first)).toBe('busy');
    expect(() => store.issue('busy')).not.toThrow();
  });

  it('refuses new tickets when the total limit is reached', () => {
    const store = new WsTicketStore({ ...limits, maxPending: 2, maxPerUser: 5 });
    store.issue('a');
    store.issue('b');
    expect(() => store.issue('c')).toThrow();
  });

  it('frees the per-user count when a ticket expires', () => {
    let now = 0;
    const store = new WsTicketStore({ ...limits, maxPerUser: 1 }, () => now);
    store.issue('u');
    now = 31_000;
    expect(() => store.issue('u')).not.toThrow();
  });
});
