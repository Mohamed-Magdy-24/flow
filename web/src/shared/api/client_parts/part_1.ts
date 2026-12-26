import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';
import { DEFAULT_TIMEOUT_MS } from './part_4';
import { retryDelay } from './part_15';

export interface RequestOptions {
  method?: string;
  body?: unknown;
  siteId?: string | null;
  anonymous?: boolean;
  /** Sends the HttpOnly refresh cookie and the CSRF header (login, refresh, logout only). */
  withCookies?: boolean;
  /**
   * One key per intended creation (document create): a retry with the same
   * key and body replays the first answer instead of creating a duplicate.
   * The caller keeps the key while the body is unchanged and mints a new one
   * when the body changes.
   */
  idempotencyKey?: string;
  /** Per-attempt deadline. Defaults to {@link DEFAULT_TIMEOUT_MS}. */
  timeoutMs?: number;
  /**
   * Extra attempts after a network failure, a timeout or a 502/503/504.
   * Only ever honoured for a request that is safe to repeat -- a read, or a
   * write carrying an idempotency key. A plain write is never replayed by
   * the client: the first attempt may have landed and only its answer was
   * lost, and repeating it could create the thing twice.
   */
  retries?: number;
  /** Base backoff between attempts (tests shrink it). */
  retryDelayMs?: number;
}
