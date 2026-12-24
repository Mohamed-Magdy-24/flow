import { z } from 'zod';
import { CURRENCY_CODE, DEFAULT_INSTALLATION_CURRENCY, normalizeCurrencyCode } from '../domain/currency.js';
import { PUSH_DEFAULTS, buildPushConfig, pushConfigIssues, type PushConfig } from './push-config.js';

export type { PushConfig } from './push-config.js';

/** A number that treats an empty string as unset, so compose passthroughs can stay blank. */
const optionalInt = (def: number, min: number, max: number) =>
  z.preprocess((v) => (v === '' || v === null ? undefined : v), z.coerce.number().int().min(min).max(max).default(def));

const PLACEHOLDER_FRAGMENTS = ['change-me', 'changeme', 'replace-with', 'placeholder', 'example', 'secret', 'password'];

/**
 * True when a signing secret looks like a sample value or is too repetitive to be random.
 * Only the field name is ever reported; the value itself is never echoed.
 */
export function isWeakSecret(value: string): boolean {
  const lower = value.toLowerCase();
  if (PLACEHOLDER_FRAGMENTS.some((f) => lower.includes(f))) return true;
  return new Set(value).size < 10;
}

/**
 * Parses CORS_ORIGINS into exact origins, or returns null when any entry is unsafe.
 * The API sends credentialed CORS responses, so a wildcard, the opaque `null` origin, a
 * non-http(s) scheme, embedded credentials, or a path/query/fragment (which never matches a
 * real Origin header and usually means a copied page URL) must fail at boot, not silently
 * widen or break the allow-list. A single trailing slash is normalized away.
 */
export function parseCorsOrigins(value: string): string[] | null {
  const entries = value.split(',').map((o) => o.trim());
  if (entries.length === 0 || entries.some((o) => o === '' || o === '*' || o === 'null')) return null;
  const origins: string[] = [];
  for (const entry of entries) {
    let url: URL;
    try { url = new URL(entry); } catch { return null; }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (url.username || url.password || url.search || url.hash) return null;
    if (url.pathname !== '' && url.pathname !== '/') return null;
    if (!origins.includes(url.origin)) origins.push(url.origin);
  }
  return origins;
}

/** Argon2id cost settings. These defaults meet the OWASP minimum for interactive sign-in and are the only place they are written. */
export const POOL_DEFAULTS = { max: 20, idleTimeoutMs: 30_000, statementTimeoutMs: 30_000, connectTimeoutMs: 10_000 } as const;
export const ARGON2_DEFAULTS = { memoryKib: 19_456, timeCost: 2, parallelism: 1 } as const;
/** Sign-in lockout and request limits. Used when the matching variable is not set; the example env file sets the same values. */
export const LIMIT_DEFAULTS = { loginMaxFailures: 5, loginLockMinutes: 15, rateLimitPerMinute: 300, loginRateLimitPerMinute: 10 } as const;

const baseSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive(),
  /** Interface the API listens on. 0.0.0.0 suits containers; set 127.0.0.1 to keep it on the host only. */
  HOST: z.string().min(1).default('0.0.0.0'),
  DATABASE_URL: z.string().url(),
  /**
   * Optional: a direct connection to Postgres, bypassing any transaction pooler (PgBouncer) that
   * DATABASE_URL points at. Session state does not survive transaction pooling, so the realtime
   * LISTEN connection, the scheduled-job advisory locks and migrations use this address. Unset:
   * DATABASE_URL itself, which is correct for the bundled single-container deployment.
   */
  DATABASE_DIRECT_URL: z.string().url().optional(),
  /** Optional: the database password on its own, so it does not have to be URL-encoded in DATABASE_URL. */
  DB_PASSWORD: z.string().min(1).optional(),
  /** Optional: where the first-run setup code is written (mode 0600). Required in production, where the code is never logged. */
  SETUP_CODE_FILE: z.string().min(1).optional(),
  /**
   * Operator alert webhook (chat/pager bridge accepting a JSON POST). Unset
   * disables alerting. HTTPS only, except loopback for a local bridge.
   */
  ALERT_WEBHOOK_URL: z.string().url().refine((value) => {
    const url = new URL(value);
    return url.protocol === 'https:' || url.hostname === '127.0.0.1' || url.hostname === 'localhost';
  }, 'ALERT_WEBHOOK_URL must be https (loopback http allowed)').optional(),
  /** Server errors (5xx) inside five minutes that raise one alert. */
  ALERT_SERVER_ERROR_THRESHOLD: z.coerce.number().int().min(1).max(10_000).default(10),
  /** Failed sign-ins inside five minutes that raise one unusual-activity alert. */
  ALERT_AUTH_FAILURE_THRESHOLD: z.coerce.number().int().min(1).max(10_000).default(20),
  DB_POOL_MAX: z.coerce.number().int().positive().default(POOL_DEFAULTS.max),
  DB_IDLE_TIMEOUT_MS: z.coerce.number().int().positive().default(POOL_DEFAULTS.idleTimeoutMs),
  /** Longest one database statement may run for the API server. */
  DB_STATEMENT_TIMEOUT_MS: z.coerce.number().int().positive().default(POOL_DEFAULTS.statementTimeoutMs),
  /** Longest a request waits for a free pooled connection before failing fast instead of queueing without bound. */
  DB_CONNECT_TIMEOUT_MS: z.coerce.number().int().positive().default(POOL_DEFAULTS.connectTimeoutMs),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive(),
  REFRESH_TTL_DAYS: z.coerce.number().int().positive(),
  CORS_ORIGINS: z.string().min(1),
  /** Failures for one (email, address) pair before that pair is locked. */
  LOGIN_MAX_FAILURES: z.coerce.number().int().positive().default(LIMIT_DEFAULTS.loginMaxFailures),
  /**
   * Backstop: failures for one account from any mix of addresses before the whole account is locked. It must be above the pair limit,
   * so one address cannot lock a user out by itself. It only stops attacks spread across many addresses.
   */
  LOGIN_ACCOUNT_MAX_FAILURES: z.coerce.number().int().positive().default(100),
  /** Failures from one client address across any accounts before that address is locked. */
  LOGIN_IP_MAX_FAILURES: z.coerce.number().int().positive().default(50),
  LOGIN_LOCK_MINUTES: z.coerce.number().int().positive().default(LIMIT_DEFAULTS.loginLockMinutes),
  ARGON2_MEMORY_KIB: z.coerce.number().int().positive().default(ARGON2_DEFAULTS.memoryKib),
  ARGON2_TIME_COST: z.coerce.number().int().positive().default(ARGON2_DEFAULTS.timeCost),
  ARGON2_PARALLELISM: z.coerce.number().int().positive().default(ARGON2_DEFAULTS.parallelism),
  /** Longest a sign-in can stay alive, counted from its first sign-in, however often it refreshes. */
  REFRESH_ABSOLUTE_TTL_DAYS: z.coerce.number().int().positive().default(30),
  /**
   * Seconds after a refresh token is rotated during which the old token still gets a new session. Two tabs or the mobile app
   * can send the same token at the same moment; without this window the second one would end the whole sign-in. 0 turns it off.
   */
  REFRESH_REUSE_GRACE_SECONDS: z.coerce.number().int().min(0).default(30),
  /**
   * The currency a paper, budget line or invoice falls back to when none was entered. Data on the
   * record itself always wins; this only replaces the old built-in assumption. ETA e-invoicing
   * needs this to stay the default: ETA settles in that currency and foreign-currency lines need
   * exchange-rate fields this build does not send.
   */
  INSTALLATION_CURRENCY: z.string().trim().regex(CURRENCY_CODE).transform(normalizeCurrencyCode).default(DEFAULT_INSTALLATION_CURRENCY),
  /**
   * Where the rate-limit counters live. Unset: in this process, which is correct for the bundled
   * single-container deployment. Set to a redis:// (or rediss://) address when several API
   * replicas run, so every replica counts against the same limit instead of each allowing its own.
   * If Redis stops answering, counting falls back to this process rather than refusing requests.
   */
  REDIS_URL: z.string().url().refine((v) => v.startsWith('redis://') || v.startsWith('rediss://'), 'must be a redis:// or rediss:// address').optional(),
  /** Prefix for the rate-limit keys in Redis, so one Redis can serve several installations. */
  RATE_LIMIT_KEY_PREFIX: z.string().min(1).max(64).default('flow:rl:'),
  /** Requests per minute per client address, across all routes. Counted per process, or in Redis when REDIS_URL is set. */
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(LIMIT_DEFAULTS.rateLimitPerMinute),
  /** Sign-in, sign-up and password-change attempts per minute per client address. Counted with the same store as above. */
  LOGIN_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(LIMIT_DEFAULTS.loginRateLimitPerMinute),
  PAGE_SIZE_DEFAULT: z.coerce.number().int().positive(),
  PAGE_SIZE_MAX: z.coerce.number().int().positive(),
  /** Lists count matches only up to this many rows, so one list request stays fast however large the table grows. */
  LIST_TOTAL_CAP: z.coerce.number().int().positive().default(10_000),
  ATTACHMENTS_DIR: z.string().min(1),
  ATTACHMENT_MAX_BYTES: z.coerce.number().int().positive(),
  /** Largest signature image an approver can store with an approval. */
  SIGNATURE_MAX_BYTES: z.coerce.number().int().positive().default(524_288),
  /** Seals integration endpoint secrets. Without it, saving a secret is refused rather than stored in the clear. */
  INTEGRATION_SECRET_KEY: z.string().min(16).optional(),
  // Where a generated sealing key is kept when no key is set in the environment.
  // The key file lives inside the installation's own directory by default, so a fresh checkout can
  // start without a writable /data - the container sets this to /data/secrets explicitly (see
  // docker-compose.yml), where the volume is mounted and the image has already made the directory.
  INTEGRATION_SECRET_KEY_FILE: z.string().min(1).default('./data/secrets/integration-secret.key'),
  CHAT_EDIT_MINUTES: z.coerce.number().int().positive(),
  /** The automation engine: how often it looks for work, how much it takes, and how it retries. */
  AUTOMATION_TICK_MS: z.coerce.number().int().min(1000).max(600_000).default(5_000),
  AUTOMATION_BATCH: z.coerce.number().int().min(1).max(200).default(10),
  AUTOMATION_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(20).default(5),
  AUTOMATION_RETRY_BASE_MS: z.coerce.number().int().min(10).max(600_000).default(2_000),
  AUTOMATION_RETRY_MAX_MS: z.coerce.number().int().min(50).max(3_600_000).default(300_000),
  AUTOMATION_LEASE_SECONDS: z.coerce.number().int().min(10).max(3_600).default(120),
  AUTOMATION_MAX_DEPTH: z.coerce.number().int().min(1).max(20).default(5),
  AUTOMATION_HTTP_TIMEOUT_MS: z.coerce.number().int().min(50).max(120_000).default(10_000),
  /** Calls one webhook token may make in a minute, and the largest payload it may carry. */
  AUTOMATION_WEBHOOK_PER_MINUTE: z.coerce.number().int().min(1).max(10_000).default(60),
  AUTOMATION_WEBHOOK_MAX_BYTES: z.coerce.number().int().min(1_024).max(1_048_576).default(65_536),
  // Secure cookies need https. A local install runs over plain http, so the safe default is off and
  // a deployment behind TLS sets it to true.
  COOKIE_SECURE: z.enum(['true', 'false']).default('false'),
  /** Number of reverse-proxy hops whose X-Forwarded-For is trusted. 0 means the socket address is used. */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  CHROME_PATH: z.string().min(1).default('chromium'),
  CHROME_NO_SANDBOX: z.enum(['true', 'false']).default('false'),
  /** Hours a returned paper's writer has to fix it and send it back. Counted from the return itself. */
  RETURN_RESUBMIT_HOURS: z.coerce.number().int().positive().default(72),
  /** How long before that date the writer is reminded. 0 turns the reminder off. */
  RETURN_REMIND_HOURS: z.coerce.number().int().min(0).default(12),
  /** How often the return-deadline sweep runs. */
  DEADLINE_SWEEP_MINUTES: z.coerce.number().positive().default(15),
  SLA_REMIND_HOURS: z.coerce.number().positive().default(24),
  SLA_ESCALATE_HOURS: z.coerce.number().positive().default(48),
  SLA_SWEEP_MINUTES: z.coerce.number().positive().default(15),
  AUTO_ARCHIVE_COMPLETED: z.enum(['true', 'false']).default('true'),
  /** How often the auto-archive job runs, and how many completed documents one run files. */
  ARCHIVE_SWEEP_MINUTES: z.coerce.number().positive().default(15),
  AUTO_ARCHIVE_BATCH_SIZE: z.coerce.number().int().positive().default(50),
  ARCHIVE_ZIP_MAX_BYTES: z.coerce.number().int().positive().default(104857600),
  ARCHIVE_ZIP_MAX_ENTRIES: z.coerce.number().int().positive().default(500),
  ARCHIVE_ZIP_MAX_TOTAL_BYTES: z.coerce.number().int().positive().default(419430400),
  /** Background text extraction (OCR, pdftotext): jobs running at once and jobs waiting. */
  EXTRACTION_CONCURRENCY: z.coerce.number().int().positive().default(2),
  EXTRACTION_MAX_PENDING: z.coerce.number().int().min(0).default(500),
  /** Zip imports allowed to run at once on one server process; further imports are refused with a busy error. */
  ARCHIVE_IMPORT_CONCURRENCY: z.coerce.number().int().positive().default(1),
  /** "Download all files" zip: refused when a document has more files or more total bytes than these. */
  BULK_ZIP_MAX_ENTRIES: z.coerce.number().int().positive().default(200),
  BULK_ZIP_MAX_TOTAL_BYTES: z.coerce.number().int().positive().default(209715200),
  AVATAR_MAX_BYTES: z.coerce.number().int().positive().default(2097152),
  /** Realtime connection tickets: how long each lives, and how many may be open at once (in total and per user). */
  REALTIME_TICKET_TTL_SECONDS: z.coerce.number().int().positive().default(30),
  REALTIME_TICKETS_MAX_PENDING: z.coerce.number().int().positive().default(10000),
  REALTIME_TICKETS_PER_USER: z.coerce.number().int().positive().default(5),
  REALTIME_TICKET_SWEEP_SECONDS: z.coerce.number().int().positive().default(60),
  /** Open realtime sockets allowed per user, and how often each socket is pinged to find dead ones. */
  REALTIME_SOCKETS_PER_USER: z.coerce.number().int().positive().default(10),
  REALTIME_HEARTBEAT_SECONDS: z.coerce.number().int().positive().default(30),
  /** Database listener reconnect: first wait and the longest wait (the wait doubles, with jitter, between these). */
  REALTIME_LISTENER_RETRY_MIN_MS: z.coerce.number().int().positive().default(1000),
  REALTIME_LISTENER_RETRY_MAX_MS: z.coerce.number().int().positive().default(30000),
  /** When true, a live-update socket handshake without an Origin header is refused. Browsers always send one; the mobile app does not. */
  REALTIME_REQUIRE_ORIGIN: z.enum(['true', 'false']).default('false'),
  UPLOAD_BLOCKED_MIME_TYPES: z.string().default('application/x-msdownload,application/x-executable,application/x-dosexec,application/x-msdos-program'),
  UPLOAD_BLOCKED_EXTENSIONS: z.string().default('exe,dll,bat,cmd,com,msi,scr,sh,js,vbs,ps1'),
  RETENTION_REFRESH_DAYS: z.coerce.number().int().positive().default(30),
  RETENTION_LOGIN_ATTEMPT_HOURS: z.coerce.number().int().positive().default(24),
  RETENTION_SWEEP_MINUTES: z.coerce.number().positive().default(60),
  RETENTION_BATCH_SIZE: z.coerce.number().int().positive().default(1000),
  /**
   * ETA signing bridge: the loopback address of the program an operator runs on the machine that
   * holds the company's USB token, and the token it was started with. Both unset means this
   * installation cannot sign, which is the honest default: Flow has no key of its own.
   */
  ETA_SIGNING_BRIDGE_URL: z.string().url().optional(),
  ETA_SIGNING_BRIDGE_TOKEN: z.string().min(16).optional(),
  /**
   * Optional overrides for ETA's published hosts. Only for a stand-in server in a test or a
   * deployment behind a proxy: leaving them unset uses the addresses ETA publishes.
   */
  ETA_IDENTITY_BASE_URL: z.string().url().optional(),
  ETA_API_BASE_URL: z.string().url().optional(),
  /** Override for the Tax Portal API host (the Portal screen); a mock in tests, unset in production. */
  ETA_PORTAL_BASE_URL: z.string().url().optional(),
  /** How long one call to ETA or to the bridge may take. */
  ETA_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120_000).default(30_000),
  SESSION_LIST_LIMIT: z.coerce.number().int().positive().default(50),
  /**
   * Two-factor authentication (TOTP). The issuer is the name authenticator apps show next to the
   * account. Digits and period are the values every authenticator assumes; they are configurable
   * so the otpauth URI and the verifier can never disagree, not so an installation can improvise.
   */
  TOTP_ISSUER: z.string().trim().min(1).max(64).default('Flow'),
  TOTP_DIGITS: z.coerce.number().int().min(6).max(8).default(6),
  TOTP_PERIOD_SECONDS: z.coerce.number().int().min(15).max(120).default(30),
  /** Time steps either side of now that still verify, for a phone clock that drifts. */
  TOTP_WINDOW_STEPS: z.coerce.number().int().min(0).max(2).default(1),
  /** Bytes of shared secret. 20 is the RFC 4226 recommendation. */
  TOTP_SECRET_BYTES: z.coerce.number().int().min(16).max(64).default(20),
  /** How long an unconfirmed enrollment stays confirmable. */
  TOTP_ENROLLMENT_TTL_MINUTES: z.coerce.number().int().positive().default(15),
  /** How long a password sign-in that still owes a code stays open, and how many codes it accepts. */
  TOTP_CHALLENGE_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  TOTP_CHALLENGE_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  /** Single-use recovery codes issued at enrollment (and on regeneration). */
  TOTP_RECOVERY_CODE_COUNT: z.coerce.number().int().min(1).max(50).default(10),
  /**
   * Outside-app push (docs/PUSH_NOTIFICATIONS.md). Each channel is all-or-none and empty
   * means unset: FCM for the mobile app, VAPID Web Push for browsers. Neither set is the
   * default and simply means notifications stay inside the app.
   */
  FCM_PROJECT_ID: z.string().optional(),
  FCM_CLIENT_EMAIL: z.string().optional(),
  FCM_PRIVATE_KEY: z.string().optional(),
  WEB_PUSH_VAPID_PUBLIC_KEY: z.string().optional(),
  WEB_PUSH_VAPID_PRIVATE_KEY: z.string().optional(),
  WEB_PUSH_VAPID_SUBJECT: z.string().optional(),
  /** One send to FCM or a push service may take at most this long. */
  PUSH_TIMEOUT_MS: optionalInt(PUSH_DEFAULTS.timeoutMs, 100, 60_000),
  /** Deliveries claimed per dispatcher pass. */
  PUSH_BATCH: optionalInt(PUSH_DEFAULTS.batch, 1, 500),
  /** Attempts before a delivery is dead-lettered. */
  PUSH_MAX_ATTEMPTS: optionalInt(PUSH_DEFAULTS.maxAttempts, 1, 20),
  /** How long a push stays worth sending; older deliveries expire unsent. */
  PUSH_TTL_SECONDS: optionalInt(PUSH_DEFAULTS.ttlSeconds, 60, 604_800),
  /** How often the dispatcher looks for due deliveries. */
  PUSH_TICK_MS: optionalInt(PUSH_DEFAULTS.tickMs, 1_000, 600_000),
  /** Claim lease; must outlast one send timeout so a delivery is never sent twice. */
  PUSH_LEASE_SECONDS: optionalInt(PUSH_DEFAULTS.leaseSeconds, 10, 3_600),
  PUSH_RETRY_BASE_MS: optionalInt(PUSH_DEFAULTS.retryBaseMs, 100, 3_600_000),
  PUSH_RETRY_MAX_MS: optionalInt(PUSH_DEFAULTS.retryMaxMs, 100, 86_400_000),
  /** Registered devices one account may hold; registering beyond it is refused. */
  PUSH_MAX_DEVICES_PER_USER: optionalInt(PUSH_DEFAULTS.maxDevicesPerUser, 1, 100),
  WEB_URL: z.string().min(1).default('http://localhost:5100'),
});

/** Puts the password into the URL with percent-encoding, so characters such as @ : / # in it cannot change the host. */
export function withDbPassword(url: string, password: string | undefined): string {
  if (!password) return url;
  const parsed = new URL(url);
  parsed.password = encodeURIComponent(password);
  return parsed.toString();
}

const schema = baseSchema.superRefine((env, ctx) => {
  if (parseCorsOrigins(env.CORS_ORIGINS) === null) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['CORS_ORIGINS'], message: 'must be exact http(s) origins, never a wildcard' });
  }
  // Resource bounds: an unbounded page size turns one list request into a full-table
  // serialization, and a multi-day access token defeats revocation-by-expiry.
  if (env.PAGE_SIZE_MAX > 1000) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['PAGE_SIZE_MAX'], message: 'must be at most 1000' });
  if (env.PAGE_SIZE_DEFAULT > env.PAGE_SIZE_MAX) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['PAGE_SIZE_DEFAULT'], message: 'must not exceed PAGE_SIZE_MAX' });
  if (env.JWT_ACCESS_TTL_SECONDS > 86_400) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['JWT_ACCESS_TTL_SECONDS'], message: 'must be at most 86400 (one day)' });
  if (env.NODE_ENV === 'production' && isWeakSecret(env.JWT_ACCESS_SECRET)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['JWT_ACCESS_SECRET'], message: 'weak or placeholder secret' });
  }
  if (env.NODE_ENV === 'production') {
    if (env.ARGON2_MEMORY_KIB < ARGON2_DEFAULTS.memoryKib) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['ARGON2_MEMORY_KIB'], message: 'below the production minimum' });
    if (env.ARGON2_TIME_COST < ARGON2_DEFAULTS.timeCost) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['ARGON2_TIME_COST'], message: 'below the production minimum' });
  }
  if (env.REFRESH_ABSOLUTE_TTL_DAYS < env.REFRESH_TTL_DAYS) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['REFRESH_ABSOLUTE_TTL_DAYS'], message: 'must be at least REFRESH_TTL_DAYS' });
  }
  if (env.RETENTION_REFRESH_DAYS < env.REFRESH_ABSOLUTE_TTL_DAYS) {
    // The purge removes revoked tokens older than this. If it were shorter than the absolute limit, the sign-in's
    // oldest surviving token would move forward and the absolute limit would never fire for an active session.
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['RETENTION_REFRESH_DAYS'], message: 'must be at least REFRESH_ABSOLUTE_TTL_DAYS' });
  }
  if (env.LOGIN_ACCOUNT_MAX_FAILURES <= env.LOGIN_MAX_FAILURES) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['LOGIN_ACCOUNT_MAX_FAILURES'], message: 'must be above LOGIN_MAX_FAILURES' });
  }
  if (env.RETURN_REMIND_HOURS >= env.RETURN_RESUBMIT_HOURS) {
    // A reminder that fires when the deadline is already due would only ever repeat the overdue notice.
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['RETURN_REMIND_HOURS'], message: 'must be below RETURN_RESUBMIT_HOURS' });
  }
  for (const field of pushConfigIssues(env)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: 'push channel is half-configured or malformed (see docs/PUSH_NOTIFICATIONS.md)' });
  }
  if (env.REALTIME_LISTENER_RETRY_MAX_MS < env.REALTIME_LISTENER_RETRY_MIN_MS) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['REALTIME_LISTENER_RETRY_MAX_MS'], message: 'must be at least REALTIME_LISTENER_RETRY_MIN_MS' });
  }
});

export type AppConfig = Readonly<{
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  host: string;
  databaseUrl: string;
  /** Direct Postgres address for LISTEN, session advisory locks and migrations; equals databaseUrl when no pooler is in front. */
  databaseDirectUrl: string;
  db: { poolMax: number; idleTimeoutMs: number; statementTimeoutMs: number; connectTimeoutMs: number };
  jwtAccessSecret: string;
  jwtAccessTtlSeconds: number;
  refreshTtlDays: number;
  corsOrigins: string[];
  loginMaxFailures: number;
  loginAccountMaxFailures: number;
  loginIpMaxFailures: number;
  loginLockMinutes: number;
  argon2: { memoryKib: number; timeCost: number; parallelism: number };
  refreshAbsoluteTtlDays: number;
  refreshReuseGraceSeconds: number;
  rateLimitPerMinute: number;
  loginRateLimitPerMinute: number;
  installationCurrency: string;
  /** Null means count rate limits in this process; an address means count them in that Redis. */
  redisUrl: string | null;
  rateLimitKeyPrefix: string;
  pageSizeDefault: number;
  pageSizeMax: number;
  listTotalCap: number;
  realtimeTicket: { ttlMs: number; maxPending: number; maxPerUser: number };
  realtimeTicketSweepMs: number;
  realtime: { socketsPerUser: number; heartbeatMs: number; listenerRetryMinMs: number; listenerRetryMaxMs: number; requireOrigin: boolean };
  attachmentsDir: string;
  attachmentMaxBytes: number;
  signatureMaxBytes: number;
  integrationSecretKey: string | undefined;
  integrationSecretKeyFile: string;
  archiveZipMaxBytes: number;
  archiveZipMaxEntries: number;
  archiveZipMaxTotalBytes: number;
  extractionConcurrency: number;
  extractionMaxPending: number;
  archiveImportConcurrency: number;
  bulkZipMaxEntries: number;
  bulkZipMaxTotalBytes: number;
  avatarMaxBytes: number;
  chatEditMinutes: number;
  trustProxyHops: number;
  cookieSecure: boolean;
  chromePath: string;
  chromeNoSandbox: boolean;
  webUrl: string;
  deadlineWindow: { resubmitHours: number; remindHours: number };
  deadlineSweepMinutes: number;
  automation: {
    tickMs: number;
    batch: number;
    retry: { maxAttempts: number; baseMs: number; maxMs: number };
    leaseSeconds: number;
    maxDepth: number;
    httpTimeoutMs: number;
    webhookPerMinute: number;
    webhookMaxBytes: number;
  };
  slaRemindHours: number;
  slaEscalateHours: number;
  slaSweepMinutes: number;
  autoArchiveCompleted: boolean;
  archiveSweepMinutes: number;
  autoArchiveBatchSize: number;
  setupCodeFile: string | null;
  alerts: { webhookUrl: string | null; serverErrorThreshold: number; authFailureThreshold: number };
  retention: { refreshDays: number; loginAttemptHours: number; sweepMinutes: number; batchSize: number };
  sessionListLimit: number;
  totp: {
    issuer: string;
    digits: number;
    periodSeconds: number;
    windowSteps: number;
    secretBytes: number;
    enrollmentTtlMinutes: number;
    challengeTtlSeconds: number;
    challengeMaxAttempts: number;
    recoveryCodeCount: number;
  };
  uploads: { blockedMimeTypes: string[]; blockedExtensions: string[] };
  push: PushConfig;
  eta: { signingBridgeUrl: string | null; signingBridgeToken: string | null; requestTimeoutMs: number; identityBaseUrl: string | null; apiBaseUrl: string | null; portalBaseUrl: string | null };
}>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  // Compose passes optional operator settings through as empty strings when
  // they are not set in .env; an empty value means "unset", never a real
  // (invalid) value, so optional URL/secret settings stay optional.
  const present = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ''));
  const parsed = schema.safeParse(present);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Invalid environment configuration: ${fields}`);
  }
  const e = parsed.data;
  return {
    nodeEnv: e.NODE_ENV,
    port: e.PORT,
    host: e.HOST,
    databaseUrl: withDbPassword(e.DATABASE_URL, e.DB_PASSWORD),
    databaseDirectUrl: withDbPassword(e.DATABASE_DIRECT_URL ?? e.DATABASE_URL, e.DB_PASSWORD),
    setupCodeFile: e.SETUP_CODE_FILE ?? null,
    alerts: {
      webhookUrl: e.ALERT_WEBHOOK_URL ?? null,
      serverErrorThreshold: e.ALERT_SERVER_ERROR_THRESHOLD,
      authFailureThreshold: e.ALERT_AUTH_FAILURE_THRESHOLD,
    },
    db: { poolMax: e.DB_POOL_MAX, idleTimeoutMs: e.DB_IDLE_TIMEOUT_MS, statementTimeoutMs: e.DB_STATEMENT_TIMEOUT_MS, connectTimeoutMs: e.DB_CONNECT_TIMEOUT_MS },
    jwtAccessSecret: e.JWT_ACCESS_SECRET,
    jwtAccessTtlSeconds: e.JWT_ACCESS_TTL_SECONDS,
    refreshTtlDays: e.REFRESH_TTL_DAYS,
    corsOrigins: parseCorsOrigins(e.CORS_ORIGINS) ?? [],
    loginMaxFailures: e.LOGIN_MAX_FAILURES,
    loginAccountMaxFailures: e.LOGIN_ACCOUNT_MAX_FAILURES,
    loginIpMaxFailures: e.LOGIN_IP_MAX_FAILURES,
    loginLockMinutes: e.LOGIN_LOCK_MINUTES,
    argon2: { memoryKib: e.ARGON2_MEMORY_KIB, timeCost: e.ARGON2_TIME_COST, parallelism: e.ARGON2_PARALLELISM },
    refreshAbsoluteTtlDays: e.REFRESH_ABSOLUTE_TTL_DAYS,
    refreshReuseGraceSeconds: e.REFRESH_REUSE_GRACE_SECONDS,
    rateLimitPerMinute: e.RATE_LIMIT_PER_MINUTE,
    loginRateLimitPerMinute: e.LOGIN_RATE_LIMIT_PER_MINUTE,
    installationCurrency: e.INSTALLATION_CURRENCY,
    redisUrl: e.REDIS_URL ?? null,
    rateLimitKeyPrefix: e.RATE_LIMIT_KEY_PREFIX,
    pageSizeDefault: e.PAGE_SIZE_DEFAULT,
    pageSizeMax: e.PAGE_SIZE_MAX,
    listTotalCap: e.LIST_TOTAL_CAP,
    realtimeTicket: { ttlMs: e.REALTIME_TICKET_TTL_SECONDS * 1000, maxPending: e.REALTIME_TICKETS_MAX_PENDING, maxPerUser: e.REALTIME_TICKETS_PER_USER },
    realtimeTicketSweepMs: e.REALTIME_TICKET_SWEEP_SECONDS * 1000,
    realtime: {
      socketsPerUser: e.REALTIME_SOCKETS_PER_USER,
      heartbeatMs: e.REALTIME_HEARTBEAT_SECONDS * 1000,
      listenerRetryMinMs: e.REALTIME_LISTENER_RETRY_MIN_MS,
      listenerRetryMaxMs: e.REALTIME_LISTENER_RETRY_MAX_MS,
      requireOrigin: e.REALTIME_REQUIRE_ORIGIN === 'true',
    },
    attachmentsDir: e.ATTACHMENTS_DIR,
    attachmentMaxBytes: e.ATTACHMENT_MAX_BYTES,
    signatureMaxBytes: e.SIGNATURE_MAX_BYTES,
    integrationSecretKey: e.INTEGRATION_SECRET_KEY,
    integrationSecretKeyFile: e.INTEGRATION_SECRET_KEY_FILE,
    archiveZipMaxBytes: e.ARCHIVE_ZIP_MAX_BYTES,
    archiveZipMaxEntries: e.ARCHIVE_ZIP_MAX_ENTRIES,
    archiveZipMaxTotalBytes: e.ARCHIVE_ZIP_MAX_TOTAL_BYTES,
    extractionConcurrency: e.EXTRACTION_CONCURRENCY,
    extractionMaxPending: e.EXTRACTION_MAX_PENDING,
    archiveImportConcurrency: e.ARCHIVE_IMPORT_CONCURRENCY,
    bulkZipMaxEntries: e.BULK_ZIP_MAX_ENTRIES,
    bulkZipMaxTotalBytes: e.BULK_ZIP_MAX_TOTAL_BYTES,
    avatarMaxBytes: e.AVATAR_MAX_BYTES,
    chatEditMinutes: e.CHAT_EDIT_MINUTES,
    trustProxyHops: e.TRUST_PROXY_HOPS,
    cookieSecure: e.COOKIE_SECURE === 'true',
    chromePath: e.CHROME_PATH,
    chromeNoSandbox: e.CHROME_NO_SANDBOX === 'true',
    webUrl: e.WEB_URL,
    deadlineWindow: { resubmitHours: e.RETURN_RESUBMIT_HOURS, remindHours: e.RETURN_REMIND_HOURS },
    deadlineSweepMinutes: e.DEADLINE_SWEEP_MINUTES,
    automation: {
      tickMs: e.AUTOMATION_TICK_MS,
      batch: e.AUTOMATION_BATCH,
      retry: { maxAttempts: e.AUTOMATION_MAX_ATTEMPTS, baseMs: e.AUTOMATION_RETRY_BASE_MS, maxMs: e.AUTOMATION_RETRY_MAX_MS },
      leaseSeconds: e.AUTOMATION_LEASE_SECONDS,
      maxDepth: e.AUTOMATION_MAX_DEPTH,
      httpTimeoutMs: e.AUTOMATION_HTTP_TIMEOUT_MS,
      webhookPerMinute: e.AUTOMATION_WEBHOOK_PER_MINUTE,
      webhookMaxBytes: e.AUTOMATION_WEBHOOK_MAX_BYTES,
    },
    slaRemindHours: e.SLA_REMIND_HOURS,
    slaEscalateHours: e.SLA_ESCALATE_HOURS,
    slaSweepMinutes: e.SLA_SWEEP_MINUTES,
    autoArchiveCompleted: e.AUTO_ARCHIVE_COMPLETED === 'true',
    archiveSweepMinutes: e.ARCHIVE_SWEEP_MINUTES,
    autoArchiveBatchSize: e.AUTO_ARCHIVE_BATCH_SIZE,
    retention: {
      refreshDays: e.RETENTION_REFRESH_DAYS,
      loginAttemptHours: e.RETENTION_LOGIN_ATTEMPT_HOURS,
      sweepMinutes: e.RETENTION_SWEEP_MINUTES,
      batchSize: e.RETENTION_BATCH_SIZE,
    },
    sessionListLimit: e.SESSION_LIST_LIMIT,
    totp: {
      issuer: e.TOTP_ISSUER,
      digits: e.TOTP_DIGITS,
      periodSeconds: e.TOTP_PERIOD_SECONDS,
      windowSteps: e.TOTP_WINDOW_STEPS,
      secretBytes: e.TOTP_SECRET_BYTES,
      enrollmentTtlMinutes: e.TOTP_ENROLLMENT_TTL_MINUTES,
      challengeTtlSeconds: e.TOTP_CHALLENGE_TTL_SECONDS,
      challengeMaxAttempts: e.TOTP_CHALLENGE_MAX_ATTEMPTS,
      recoveryCodeCount: e.TOTP_RECOVERY_CODE_COUNT,
    },
    uploads: {
      blockedMimeTypes: e.UPLOAD_BLOCKED_MIME_TYPES.split(',').map((t) => t.trim()).filter(Boolean),
      blockedExtensions: e.UPLOAD_BLOCKED_EXTENSIONS.split(',').map((t) => t.trim()).filter(Boolean),
    },
    push: buildPushConfig(e),
    eta: {
      signingBridgeUrl: e.ETA_SIGNING_BRIDGE_URL ?? null,
      signingBridgeToken: e.ETA_SIGNING_BRIDGE_TOKEN ?? null,
      requestTimeoutMs: e.ETA_REQUEST_TIMEOUT_MS,
      identityBaseUrl: e.ETA_IDENTITY_BASE_URL ?? null,
      apiBaseUrl: e.ETA_API_BASE_URL ?? null,
      portalBaseUrl: e.ETA_PORTAL_BASE_URL ?? null,
    },
  };
}
