import { z } from 'zod';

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

const baseSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive(),
  DATABASE_URL: z.string().url(),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive(),
  REFRESH_TTL_DAYS: z.coerce.number().int().positive(),
  CORS_ORIGINS: z.string().min(1),
  LOGIN_MAX_FAILURES: z.coerce.number().int().positive(),
  LOGIN_LOCK_MINUTES: z.coerce.number().int().positive(),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive(),
  LOGIN_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive(),
  PAGE_SIZE_DEFAULT: z.coerce.number().int().positive(),
  PAGE_SIZE_MAX: z.coerce.number().int().positive(),
  ATTACHMENTS_DIR: z.string().min(1),
  ATTACHMENT_MAX_BYTES: z.coerce.number().int().positive(),
  CHAT_EDIT_MINUTES: z.coerce.number().int().positive(),
  /** Number of reverse-proxy hops whose X-Forwarded-For is trusted. 0 means the socket address is used. */
  COOKIE_SECURE: z.enum(['true', 'false']).default('true'),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  CHROME_PATH: z.string().min(1).default('chromium'),
  CHROME_NO_SANDBOX: z.enum(['true', 'false']).default('false'),
  SLA_REMIND_HOURS: z.coerce.number().positive().default(24),
  SLA_ESCALATE_HOURS: z.coerce.number().positive().default(48),
  SLA_SWEEP_MINUTES: z.coerce.number().positive().default(15),
  AUTO_ARCHIVE_COMPLETED: z.enum(['true', 'false']).default('true'),
  ARCHIVE_ZIP_MAX_BYTES: z.coerce.number().int().positive().default(104857600),
  ARCHIVE_ZIP_MAX_ENTRIES: z.coerce.number().int().positive().default(500),
  ARCHIVE_ZIP_MAX_TOTAL_BYTES: z.coerce.number().int().positive().default(419430400),
  AVATAR_MAX_BYTES: z.coerce.number().int().positive().default(2097152),
  WEB_URL: z.string().min(1).default('http://localhost:5100'),
});

const schema = baseSchema.superRefine((env, ctx) => {
  if (env.NODE_ENV === 'production' && isWeakSecret(env.JWT_ACCESS_SECRET)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['JWT_ACCESS_SECRET'], message: 'weak or placeholder secret' });
  }
});

export type AppConfig = Readonly<{
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  databaseUrl: string;
  jwtAccessSecret: string;
  jwtAccessTtlSeconds: number;
  refreshTtlDays: number;
  corsOrigins: string[];
  loginMaxFailures: number;
  loginLockMinutes: number;
  rateLimitPerMinute: number;
  loginRateLimitPerMinute: number;
  pageSizeDefault: number;
  pageSizeMax: number;
  attachmentsDir: string;
  attachmentMaxBytes: number;
  archiveZipMaxBytes: number;
  archiveZipMaxEntries: number;
  archiveZipMaxTotalBytes: number;
  avatarMaxBytes: number;
  chatEditMinutes: number;
  trustProxyHops: number;
  cookieSecure: boolean;
  chromePath: string;
  chromeNoSandbox: boolean;
  webUrl: string;
  slaRemindHours: number;
  slaEscalateHours: number;
  slaSweepMinutes: number;
  autoArchiveCompleted: boolean;
}>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Invalid environment configuration: ${fields}`);
  }
  const e = parsed.data;
  return {
    nodeEnv: e.NODE_ENV,
    port: e.PORT,
    databaseUrl: e.DATABASE_URL,
    jwtAccessSecret: e.JWT_ACCESS_SECRET,
    jwtAccessTtlSeconds: e.JWT_ACCESS_TTL_SECONDS,
    refreshTtlDays: e.REFRESH_TTL_DAYS,
    corsOrigins: e.CORS_ORIGINS.split(',').map((o) => o.trim()),
    loginMaxFailures: e.LOGIN_MAX_FAILURES,
    loginLockMinutes: e.LOGIN_LOCK_MINUTES,
    rateLimitPerMinute: e.RATE_LIMIT_PER_MINUTE,
    loginRateLimitPerMinute: e.LOGIN_RATE_LIMIT_PER_MINUTE,
    pageSizeDefault: e.PAGE_SIZE_DEFAULT,
    pageSizeMax: e.PAGE_SIZE_MAX,
    attachmentsDir: e.ATTACHMENTS_DIR,
    attachmentMaxBytes: e.ATTACHMENT_MAX_BYTES,
    archiveZipMaxBytes: e.ARCHIVE_ZIP_MAX_BYTES,
    archiveZipMaxEntries: e.ARCHIVE_ZIP_MAX_ENTRIES,
    archiveZipMaxTotalBytes: e.ARCHIVE_ZIP_MAX_TOTAL_BYTES,
    avatarMaxBytes: e.AVATAR_MAX_BYTES,
    chatEditMinutes: e.CHAT_EDIT_MINUTES,
    trustProxyHops: e.TRUST_PROXY_HOPS,
    cookieSecure: e.COOKIE_SECURE === 'true',
    chromePath: e.CHROME_PATH,
    chromeNoSandbox: e.CHROME_NO_SANDBOX === 'true',
    webUrl: e.WEB_URL,
    slaRemindHours: e.SLA_REMIND_HOURS,
    slaEscalateHours: e.SLA_ESCALATE_HOURS,
    slaSweepMinutes: e.SLA_SWEEP_MINUTES,
    autoArchiveCompleted: e.AUTO_ARCHIVE_COMPLETED === 'true',
  };
}
