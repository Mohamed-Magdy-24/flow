import { randomBytes } from 'node:crypto';
import { tooBusy } from '../../shared/errors.js';

export type TicketLimits = {
  /** How long a ticket stays valid, in milliseconds. */
  ttlMs: number;
  /** Most tickets held at once across all users on this server. */
  maxPending: number;
  /** Most tickets one user may hold at once, so one account cannot fill the store. */
  maxPerUser: number;
};

/**
 * Short-lived, single-use tickets for opening the realtime socket. The browser exchanges its
 * Bearer token for a ticket over HTTPS, then passes only the ticket on the WebSocket URL. A ticket
 * is useless after one connect or after its lifetime, so a URL that is logged or shared leaks nothing
 * that grants API access. Limits come from config; going over them is a busy error, not a crash.
 */
export class WsTicketStore {
  private readonly tickets = new Map<string, { userId: string; expiresAt: number }>();
  private readonly perUser = new Map<string, number>();

  constructor(
    private readonly limits: TicketLimits,
    private readonly now: () => number = Date.now,
  ) {}

  issue(userId: string): { ticket: string; expiresInSeconds: number } {
    this.sweep();
    if ((this.perUser.get(userId) ?? 0) >= this.limits.maxPerUser) throw tooBusy('Too many open connection requests. Try again in a moment.');
    if (this.tickets.size >= this.limits.maxPending) throw tooBusy('The server is busy. Try again in a moment.');
    const ticket = randomBytes(32).toString('base64url');
    this.tickets.set(ticket, { userId, expiresAt: this.now() + this.limits.ttlMs });
    this.perUser.set(userId, (this.perUser.get(userId) ?? 0) + 1);
    return { ticket, expiresInSeconds: this.limits.ttlMs / 1000 };
  }

  /** Returns the user id and removes the ticket, so it cannot be used twice. */
  consume(ticket: string): string | null {
    const entry = this.tickets.get(ticket);
    if (!entry) return null;
    this.remove(ticket, entry.userId);
    return entry.expiresAt >= this.now() ? entry.userId : null;
  }

  /** Removes expired tickets. Runs on every issue and on a timer, so memory stays bounded when nobody connects. */
  sweep(): void {
    const t = this.now();
    for (const [key, entry] of this.tickets) {
      if (entry.expiresAt < t) this.remove(key, entry.userId);
    }
  }

  get pendingCount(): number {
    return this.tickets.size;
  }

  private remove(ticket: string, userId: string): void {
    this.tickets.delete(ticket);
    const left = (this.perUser.get(userId) ?? 1) - 1;
    if (left > 0) this.perUser.set(userId, left);
    else this.perUser.delete(userId);
  }
}
