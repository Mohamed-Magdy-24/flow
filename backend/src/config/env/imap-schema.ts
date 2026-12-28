import { z } from 'zod';
import { IMAP_DEFAULTS } from '../imap-config.js';
import { optionalInt } from './env-defaults.js';
export const imapSchemaFields = {
  /**
   * Email-to-paper mailbox poller (#55, docs/productivity.md). Off by default:
   * it runs only when EMAIL_IMAP_ENABLED=true and host/user/password are all
   * set. TLS is required (implicit, or STARTTLS upgrade); plaintext needs the
   * explicit EMAIL_IMAP_ALLOW_PLAINTEXT opt-out and is for a local test
   * mailbox only. The password is never logged or shown in any status.
   */
  EMAIL_IMAP_ENABLED: z.enum(['true', 'false']).default('false'),
  EMAIL_IMAP_HOST: z.string().optional(),
  EMAIL_IMAP_PORT: optionalInt(IMAP_DEFAULTS.port, 1, 65_535),
  EMAIL_IMAP_TLS: z.enum(['implicit', 'starttls', 'none']).default('implicit'),
  EMAIL_IMAP_ALLOW_PLAINTEXT: z.enum(['true', 'false']).default('false'),
  EMAIL_IMAP_USER: z.string().optional(),
  EMAIL_IMAP_PASSWORD: z.string().optional(),
  EMAIL_IMAP_MAILBOX: z.string().optional(),
  EMAIL_IMAP_POLL_SECONDS: optionalInt(IMAP_DEFAULTS.pollSeconds, 10, 3_600),
  EMAIL_IMAP_MAX_MESSAGES: optionalInt(IMAP_DEFAULTS.maxMessages, 1, 50),
  /** At most the parser's own bound: a larger message could never become a paper. */
  EMAIL_IMAP_MAX_BYTES: optionalInt(IMAP_DEFAULTS.maxBytes, 1_024, 1_000_000),
  EMAIL_IMAP_TIMEOUT_MS: optionalInt(IMAP_DEFAULTS.timeoutMs, 1_000, 120_000),
  EMAIL_IMAP_DEFAULT_TYPE_CODE: z.string().optional(),
  EMAIL_IMAP_DEFAULT_SITE_ID: z.string().optional(),
  /** Sender verification (Authentication-Results); false only for a trusted internal relay. */
  EMAIL_IMAP_REQUIRE_SENDER_AUTH: z.enum(['true', 'false']).default('true'),
};
