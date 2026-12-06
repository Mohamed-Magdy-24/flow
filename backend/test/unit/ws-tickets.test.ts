import { describe, expect, it } from 'vitest';
import { WsTicketStore } from '../../src/infrastructure/realtime/tickets.js';

describe('WsTicketStore', () => {
  it('returns the user once, then nothing', () => {
    const store = new WsTicketStore();
    const { ticket } = store.issue('user-1');
    expect(store.consume(ticket)).toBe('user-1');
    expect(store.consume(ticket)).toBeNull();
  });

  it('expires after 30 seconds', () => {
    let now = 1_000_000;
    const store = new WsTicketStore(() => now);
    const { ticket, expiresInSeconds } = store.issue('user-1');
    expect(expiresInSeconds).toBe(30);
    now += 30_001;
    expect(store.consume(ticket)).toBeNull();
  });

  it('still accepts a ticket just before expiry', () => {
    let now = 1_000_000;
    const store = new WsTicketStore(() => now);
    const { ticket } = store.issue('user-1');
    now += 29_000;
    expect(store.consume(ticket)).toBe('user-1');
  });

  it('issues unguessable, distinct tickets', () => {
    const store = new WsTicketStore();
    const seen = new Set(Array.from({ length: 50 }, (_, i) => store.issue(`u${i}`).ticket));
    expect(seen.size).toBe(50);
    for (const t of seen) expect(t.length).toBeGreaterThanOrEqual(43);
  });

  it('rejects unknown tickets', () => {
    expect(new WsTicketStore().consume('not-a-ticket')).toBeNull();
  });

  it('drops expired entries when new tickets are issued', () => {
    let now = 0;
    const store = new WsTicketStore(() => now);
    store.issue('a');
    store.issue('b');
    now = 60_000;
    store.issue('c');
    expect(store.pendingCount).toBe(1);
  });

  it('caps pending tickets per user so one user cannot starve the rest', () => {
    const store = new WsTicketStore();
    for (let i = 0; i < 5; i += 1) store.issue('greedy');
    expect(() => store.issue('greedy')).toThrowError(/Too many open realtime tickets/);
    expect(() => store.issue('other')).not.toThrow();
  });
});
