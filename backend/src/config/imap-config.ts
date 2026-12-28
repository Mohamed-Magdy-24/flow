/**
 * Email-to-paper mailbox poller configuration (#55). The poller is off unless
 * the operator both enables it (EMAIL_IMAP_ENABLED=true) and supplies a
 * mailbox (host, user, password) in the environment — the same all-or-none,
 * empty-means-unset shape as push (push-config.ts), so compose passthroughs
 * never half-configure it. The password is a secret: it is only ever handed
 * to the IMAP login, never logged, never put in a DTO, and config problems
 * report field names only.
 *
 * TLS is required by default (implicit TLS, port 993). STARTTLS upgrades a
 * plain connection before login. Plaintext (`none`) is an explicit operator
 * opt-out for a local test mailbox and additionally needs
 * EMAIL_IMAP_ALLOW_PLAINTEXT=true, so a typo can never silently downgrade
 * the credential exchange.
 */
export type ImapTlsMode = 'implicit' | 'starttls' | 'none';

export interface ImapConfig {
  enabled: boolean;
  /** Host, user and password all present and well-formed. */
  configured: boolean;
  host: string | null;
  port: number;
  tls: ImapTlsMode;
  user: string | null;
  /** Secret. Never log, never serialise. */
  password: string | null;
  mailbox: string;
  pollSeconds: number;
  maxMessages: number;
  maxBytes: number;
  timeoutMs: number;
  /** Fallbacks when a message names no [TYPE] / site: line; null = required in the message. */
  defaultTypeCode: string | null;
  defaultSiteId: string | null;
  /**
   * A mailbox message's From header is forgeable by anyone who can mail the
   * mailbox, unlike the paste path where the signed-in account is the proof.
   * So by default the receiving server's Authentication-Results must show
   * DMARC (or aligned DKIM) passing for the sender. An operator whose
   * mailbox is reachable only from a trusted internal relay may turn this
   * off explicitly.
   */
  requireSenderAuth: boolean;
  /** Environment field names still missing for a usable mailbox. */
  missing: string[];
}

export const IMAP_DEFAULTS = {
  port: 993,
  mailbox: 'INBOX',
  pollSeconds: 60,
  maxMessages: 10,
  maxBytes: 1_000_000,
  timeoutMs: 30_000,
} as const;

/** The raw environment fields, as the schema hands them over (numbers already coerced). */
export interface ImapEnv {
  EMAIL_IMAP_ENABLED: string;
  EMAIL_IMAP_HOST?: string;
  EMAIL_IMAP_PORT: number;
  EMAIL_IMAP_TLS: string;
  EMAIL_IMAP_ALLOW_PLAINTEXT: string;
  EMAIL_IMAP_USER?: string;
  EMAIL_IMAP_PASSWORD?: string;
  EMAIL_IMAP_MAILBOX?: string;
  EMAIL_IMAP_POLL_SECONDS: number;
  EMAIL_IMAP_MAX_MESSAGES: number;
  EMAIL_IMAP_MAX_BYTES: number;
  EMAIL_IMAP_TIMEOUT_MS: number;
  EMAIL_IMAP_DEFAULT_TYPE_CODE?: string;
  EMAIL_IMAP_DEFAULT_SITE_ID?: string;
  EMAIL_IMAP_REQUIRE_SENDER_AUTH: string;
}

const set = (v: string | undefined): string | null => {
  const t = v?.trim();
  return t ? t : null;
};

// Hostname or IP literal only: no scheme, no path, no credentials smuggled in.
const HOST = /^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$/;
const TYPE_CODE = /^[A-Za-z0-9_-]{1,32}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hasControl = (v: string): boolean => /[\u0000-\u001f\u007f]/.test(v);

function mailboxIssues(env: ImapEnv): string[] {
  const host = set(env.EMAIL_IMAP_HOST);
  const user = set(env.EMAIL_IMAP_USER);
  // A password may legitimately start or end with a space; only emptiness is unset.
  const password = env.EMAIL_IMAP_PASSWORD ? env.EMAIL_IMAP_PASSWORD : null;
  const present = [host, user, password].filter(Boolean).length;
  const enabled = env.EMAIL_IMAP_ENABLED === 'true';
  if (present === 0) return enabled ? ['EMAIL_IMAP_HOST', 'EMAIL_IMAP_USER', 'EMAIL_IMAP_PASSWORD'] : [];
  if (present < 3) {
    return [
      ...(host ? [] : ['EMAIL_IMAP_HOST']),
      ...(user ? [] : ['EMAIL_IMAP_USER']),
      ...(password ? [] : ['EMAIL_IMAP_PASSWORD']),
    ];
  }
  const issues: string[] = [];
  if (!HOST.test(host!) || host!.includes('..')) issues.push('EMAIL_IMAP_HOST');
  if (user!.length > 256 || hasControl(user!)) issues.push('EMAIL_IMAP_USER');
  if (hasControl(password!)) issues.push('EMAIL_IMAP_PASSWORD');
  return issues;
}

/** Field names that are wrong; empty when the poller is off or fully configured. */
export function imapConfigIssues(env: ImapEnv): string[] {
  const issues = mailboxIssues(env);
  const mailbox = set(env.EMAIL_IMAP_MAILBOX);
  if (mailbox && (mailbox.length > 128 || hasControl(mailbox))) issues.push('EMAIL_IMAP_MAILBOX');
  if (env.EMAIL_IMAP_TLS === 'none' && env.EMAIL_IMAP_ALLOW_PLAINTEXT !== 'true') {
    issues.push('EMAIL_IMAP_ALLOW_PLAINTEXT');
  }
  const typeCode = set(env.EMAIL_IMAP_DEFAULT_TYPE_CODE);
  if (typeCode && !TYPE_CODE.test(typeCode)) issues.push('EMAIL_IMAP_DEFAULT_TYPE_CODE');
  const siteId = set(env.EMAIL_IMAP_DEFAULT_SITE_ID);
  if (siteId && !UUID.test(siteId)) issues.push('EMAIL_IMAP_DEFAULT_SITE_ID');
  return issues;
}

export function buildImapConfig(env: ImapEnv): ImapConfig {
  const host = set(env.EMAIL_IMAP_HOST);
  const user = set(env.EMAIL_IMAP_USER);
  const password = env.EMAIL_IMAP_PASSWORD ? env.EMAIL_IMAP_PASSWORD : null;
  const missing = [
    ...(host ? [] : ['EMAIL_IMAP_HOST']),
    ...(user ? [] : ['EMAIL_IMAP_USER']),
    ...(password ? [] : ['EMAIL_IMAP_PASSWORD']),
  ];
  const tls: ImapTlsMode = env.EMAIL_IMAP_TLS === 'starttls' || env.EMAIL_IMAP_TLS === 'none'
    ? env.EMAIL_IMAP_TLS
    : 'implicit';
  return {
    enabled: env.EMAIL_IMAP_ENABLED === 'true',
    configured: missing.length === 0,
    host,
    port: env.EMAIL_IMAP_PORT,
    tls,
    user,
    password,
    mailbox: set(env.EMAIL_IMAP_MAILBOX) ?? IMAP_DEFAULTS.mailbox,
    pollSeconds: env.EMAIL_IMAP_POLL_SECONDS,
    maxMessages: env.EMAIL_IMAP_MAX_MESSAGES,
    maxBytes: env.EMAIL_IMAP_MAX_BYTES,
    timeoutMs: env.EMAIL_IMAP_TIMEOUT_MS,
    defaultTypeCode: set(env.EMAIL_IMAP_DEFAULT_TYPE_CODE)?.toUpperCase() ?? null,
    defaultSiteId: set(env.EMAIL_IMAP_DEFAULT_SITE_ID),
    requireSenderAuth: env.EMAIL_IMAP_REQUIRE_SENDER_AUTH !== 'false',
    missing,
  };
}
