import type { ImapConfig } from '../../config/imap-config.js';
import { ImapError, type ImapTransport } from './imap-client.js';
import { EmailPaperError, type EmailPaperResult } from './email-paper-service.js';

/**
 * The email-to-paper mailbox poller (#55). Off unless the operator enabled
 * and configured it; each poll takes at most maxMessages unseen messages,
 * feeds each raw message into the same pipeline as the paste endpoint, and
 * marks a message \Seen only after its paper exists (a replay counts: the
 * paper is there). Anything refused stays unseen, so fixing the cause — an
 * account created, a type added — lets the next poll succeed; the status
 * surface reports counts and the last error category, never a sender,
 * subject, host, user or password.
 *
 * Failure backoff: a poll that made no progress (connection refused, login
 * refused, every message refused) waits pollSeconds, doubling per
 * consecutive failure up to 30 minutes. Any success resets it. Scheduling
 * and the single-instance lease live in main.ts (advisory lock, like every
 * other job); pollOnce itself also refuses to overlap with itself.
 */
export type ImapPollErrorCategory =
  | 'connect' | 'tls' | 'auth' | 'mailbox' | 'protocol' | 'timeout' | 'oversize'
  | 'unreadable' | 'sender_unknown' | 'sender_unverified' | 'sender_mismatch'
  | 'missing_type' | 'missing_site' | 'refused' | 'mark_seen' | 'unknown';

export interface ImapPollResult {
  ran: boolean;
  reason?: 'disabled' | 'not_configured' | 'backoff' | 'already_running';
  unseen: number;
  created: number;
  replayed: number;
  failed: number;
  oversize: number;
  lastErrorCategory: ImapPollErrorCategory | null;
}

export interface ImapPollerStatus {
  configured: boolean;
  enabled: boolean;
  tls: ImapConfig['tls'];
  requireSenderAuth: boolean;
  missing: string[];
  pollSeconds: number;
  lastPollAt: string | null;
  lastSuccessAt: string | null;
  lastErrorCategory: ImapPollErrorCategory | null;
  consecutiveFailures: number;
  nextPollAt: string | null;
  lastResult: { unseen: number; created: number; replayed: number; failed: number; oversize: number } | null;
}

const MAX_BACKOFF_MS = 30 * 60_000;

type Ingest = (raw: string) => Promise<EmailPaperResult>;

export class ImapPoller {
  private running = false;
  private lastPollAt: Date | null = null;
  private lastSuccessAt: Date | null = null;
  private lastErrorCategory: ImapPollErrorCategory | null = null;
  private consecutiveFailures = 0;
  private nextPollAt: Date | null = null;
  private lastResult: ImapPollerStatus['lastResult'] = null;

  constructor(
    private readonly config: ImapConfig,
    private readonly transport: ImapTransport,
    private readonly ingest: Ingest,
    private readonly now: () => Date = () => new Date(),
  ) {}

  status(): ImapPollerStatus {
    return {
      configured: this.config.configured,
      enabled: this.config.enabled,
      tls: this.config.tls,
      requireSenderAuth: this.config.requireSenderAuth,
      missing: [...this.config.missing],
      pollSeconds: this.config.pollSeconds,
      lastPollAt: this.lastPollAt?.toISOString() ?? null,
      lastSuccessAt: this.lastSuccessAt?.toISOString() ?? null,
      lastErrorCategory: this.lastErrorCategory,
      consecutiveFailures: this.consecutiveFailures,
      nextPollAt: this.nextPollAt?.toISOString() ?? null,
      lastResult: this.lastResult ? { ...this.lastResult } : null,
    };
  }

  private skipped(reason: NonNullable<ImapPollResult['reason']>): ImapPollResult {
    return { ran: false, reason, unseen: 0, created: 0, replayed: 0, failed: 0, oversize: 0, lastErrorCategory: this.lastErrorCategory };
  }

  private noteFailure(category: ImapPollErrorCategory): void {
    this.consecutiveFailures += 1;
    this.lastErrorCategory = category;
    const waitMs = Math.min(this.config.pollSeconds * 1000 * 2 ** (this.consecutiveFailures - 1), MAX_BACKOFF_MS);
    this.nextPollAt = new Date(this.now().getTime() + waitMs);
  }

  async pollOnce(): Promise<ImapPollResult> {
    if (!this.config.enabled) return this.skipped('disabled');
    if (!this.config.configured) return this.skipped('not_configured');
    if (this.running) return this.skipped('already_running');
    if (this.nextPollAt && this.now() < this.nextPollAt) return this.skipped('backoff');
    this.running = true;
    this.lastPollAt = this.now();
    const result: ImapPollResult = {
      ran: true, unseen: 0, created: 0, replayed: 0, failed: 0, oversize: 0, lastErrorCategory: null,
    };
    try {
      const session = await this.transport.connect(this.config);
      try {
        const uids = await session.listUnseen(this.config.maxMessages);
        result.unseen = uids.length;
        for (const uid of uids) {
          try {
            const raw = await session.fetchRaw(uid, this.config.maxBytes);
            const ingested = await this.ingest(raw.toString('utf8'));
            if (ingested.replayed) result.replayed += 1;
            else result.created += 1;
            // Only now — the paper exists — may the message be marked read.
            // If marking fails it stays unseen and the idempotent pipeline
            // replays it next poll without duplicating the paper.
            try {
              await session.markSeen(uid);
            } catch {
              result.failed += 1;
              result.lastErrorCategory = 'mark_seen';
            }
          } catch (err) {
            result.failed += 1;
            const category = categoryOf(err);
            if (category === 'oversize') result.oversize += 1;
            result.lastErrorCategory = category;
          }
        }
      } finally {
        await session.close().catch(() => undefined);
      }
    } catch (err) {
      result.failed += 1;
      result.lastErrorCategory = categoryOf(err);
    } finally {
      this.running = false;
    }
    this.lastResult = {
      unseen: result.unseen, created: result.created, replayed: result.replayed,
      failed: result.failed, oversize: result.oversize,
    };
    if (result.created + result.replayed > 0 || (result.failed === 0 && result.ran)) {
      this.consecutiveFailures = 0;
      this.nextPollAt = null;
      this.lastSuccessAt = this.now();
      if (result.failed === 0) this.lastErrorCategory = null;
      else this.lastErrorCategory = result.lastErrorCategory;
    } else if (result.lastErrorCategory) {
      this.noteFailure(result.lastErrorCategory);
    }
    return result;
  }
}

function categoryOf(err: unknown): ImapPollErrorCategory {
  if (err instanceof ImapError) return err.category;
  if (err instanceof EmailPaperError) return err.category;
  return 'unknown';
}
