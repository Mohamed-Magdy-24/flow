import { randomBytes } from 'node:crypto';

const TICKET_TTL_MS = 30_000;
const MAX_PENDING = 10_000;

/**
 * Short-lived, single-use tickets for opening the realtime socket. The browser exchanges its
 * Bearer token for a ticket over HTTPS, then passes only the ticket on the WebSocket URL. A ticket
 * is useless after one connect or after 30 seconds, so a URL that is logged or shared leaks nothing
 * that grants API access.
 */
export class WsTicketStore {
  private readonly tickets = new Map<string, { userId: string; expiresAt: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  issue(userId: string): { ticket: string; expiresInSeconds: number } {
    this.sweep();
    if (this.tickets.size >= MAX_PENDING) throw new Error('too many pending realtime tickets');
    const ticket = randomBytes(32).toString('base64url');
    this.tickets.set(ticket, { userId, expiresAt: this.now() + TICKET_TTL_MS });
    return { ticket, expiresInSeconds: TICKET_TTL_MS / 1000 };
  }

  /** Returns the user id and removes the ticket, so it cannot be used twice. */
  consume(ticket: string): string | null {
    const entry = this.tickets.get(ticket);
    if (!entry) return null;
    this.tickets.delete(ticket);
    return entry.expiresAt >= this.now() ? entry.userId : null;
  }

  private sweep(): void {
    const t = this.now();
    for (const [key, entry] of this.tickets) {
      if (entry.expiresAt < t) this.tickets.delete(key);
    }
  }

  get pendingCount(): number {
    return this.tickets.size;
  }
}
