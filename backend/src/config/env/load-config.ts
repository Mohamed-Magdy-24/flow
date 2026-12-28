import { buildPushConfig } from '../push-config.js';
import { buildImapConfig } from '../imap-config.js';
import { buildOidcConfig } from '../oidc-config.js';
import { parseCorsOrigins } from './env-defaults.js';
import { schema, withDbPassword } from './config-schema.js';
import type { AppConfig } from './config-schema.js';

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
    imap: buildImapConfig(e),
    oidc: buildOidcConfig(e),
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
