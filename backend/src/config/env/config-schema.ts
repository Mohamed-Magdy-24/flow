import { z } from 'zod';
import { pushConfigIssues, type PushConfig } from '../push-config.js';
import { imapConfigIssues, type ImapConfig } from '../imap-config.js';
import { oidcConfigIssues, type OidcConfig } from '../oidc-config.js';
import { parseCorsOrigins, isWeakSecret, ARGON2_DEFAULTS } from './env-defaults.js';
import { baseSchema } from './base-schema.js';

export function withDbPassword(url: string, password: string | undefined): string {
  if (!password) return url;
  const parsed = new URL(url);
  parsed.password = encodeURIComponent(password);
  return parsed.toString();
}

export const schema = baseSchema.superRefine((env, ctx) => {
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
  for (const field of imapConfigIssues(env)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: 'email mailbox poller is half-configured or malformed (see docs/productivity.md)' });
  }
  for (const field of oidcConfigIssues(env)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: 'single sign-on is enabled but half-configured or malformed (see docs/SSO_OIDC.md)' });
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
  imap: ImapConfig;
  oidc: OidcConfig;
  eta: { signingBridgeUrl: string | null; signingBridgeToken: string | null; requestTimeoutMs: number; identityBaseUrl: string | null; apiBaseUrl: string | null; portalBaseUrl: string | null };
}>;
