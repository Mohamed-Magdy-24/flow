import { createPrivateKey, createPublicKey } from 'node:crypto';

/**
 * Outside-app push configuration. Each channel is all-or-none: FCM needs its project,
 * service-account email and private key together, Web Push needs the VAPID pair and a
 * subject together. A channel with nothing set is simply off — the honest default, and
 * what an installation that never configured push runs. Empty strings count as unset,
 * so compose passthroughs (`${VAR:-}`) never half-configure a channel. Values are never
 * echoed in errors; only field names are reported.
 */
export interface FcmConfig {
  projectId: string;
  clientEmail: string;
  /** PEM, with literal `\n` escapes from the environment already unfolded. */
  privateKey: string;
}

export interface WebPushConfig {
  /** Base64url uncompressed P-256 point (65 bytes); safe to hand to browsers. */
  publicKey: string;
  /** Base64url 32-byte P-256 private scalar. Secret. */
  privateKey: string;
  /** `mailto:` address or https URL identifying the sender to push services. */
  subject: string;
}

export interface PushConfig {
  fcm: FcmConfig | null;
  webPush: WebPushConfig | null;
  timeoutMs: number;
  batch: number;
  maxAttempts: number;
  ttlSeconds: number;
  tickMs: number;
  leaseSeconds: number;
  retryBaseMs: number;
  retryMaxMs: number;
  maxDevicesPerUser: number;
}

export const PUSH_DEFAULTS = {
  timeoutMs: 10_000,
  batch: 50,
  maxAttempts: 5,
  ttlSeconds: 86_400,
  tickMs: 15_000,
  leaseSeconds: 120,
  retryBaseMs: 30_000,
  retryMaxMs: 3_600_000,
  maxDevicesPerUser: 10,
} as const;

/** The raw environment fields, as the schema hands them over (numbers already coerced). */
export interface PushEnv {
  FCM_PROJECT_ID?: string;
  FCM_CLIENT_EMAIL?: string;
  FCM_PRIVATE_KEY?: string;
  WEB_PUSH_VAPID_PUBLIC_KEY?: string;
  WEB_PUSH_VAPID_PRIVATE_KEY?: string;
  WEB_PUSH_VAPID_SUBJECT?: string;
  PUSH_TIMEOUT_MS: number;
  PUSH_BATCH: number;
  PUSH_MAX_ATTEMPTS: number;
  PUSH_TTL_SECONDS: number;
  PUSH_TICK_MS: number;
  PUSH_LEASE_SECONDS: number;
  PUSH_RETRY_BASE_MS: number;
  PUSH_RETRY_MAX_MS: number;
  PUSH_MAX_DEVICES_PER_USER: number;
}

const set = (v: string | undefined): string | null => {
  const t = v?.trim();
  return t ? t : null;
};

function fcmIssues(env: PushEnv): string[] {
  const projectId = set(env.FCM_PROJECT_ID);
  const clientEmail = set(env.FCM_CLIENT_EMAIL);
  const privateKey = set(env.FCM_PRIVATE_KEY);
  const present = [projectId, clientEmail, privateKey].filter(Boolean).length;
  if (present === 0) return [];
  if (present < 3) {
    return [
      ...(projectId ? [] : ['FCM_PROJECT_ID']),
      ...(clientEmail ? [] : ['FCM_CLIENT_EMAIL']),
      ...(privateKey ? [] : ['FCM_PRIVATE_KEY']),
    ];
  }
  const issues: string[] = [];
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId!)) issues.push('FCM_PROJECT_ID');
  if (!/^[^\s@]+@[^\s@]+\.iam\.gserviceaccount\.com$/.test(clientEmail!)) issues.push('FCM_CLIENT_EMAIL');
  try {
    const key = createPrivateKey(privateKey!.replace(/\\n/g, '\n'));
    if (key.asymmetricKeyType !== 'rsa') issues.push('FCM_PRIVATE_KEY');
  } catch {
    issues.push('FCM_PRIVATE_KEY');
  }
  return issues;
}

function vapidKeyPairIssues(publicKey: string, privateKey: string): boolean {
  try {
    const pub = Buffer.from(publicKey, 'base64url');
    const priv = Buffer.from(privateKey, 'base64url');
    if (pub.length !== 65 || pub[0] !== 0x04 || priv.length !== 32) return true;
    const x = pub.subarray(1, 33).toString('base64url');
    const y = pub.subarray(33, 65).toString('base64url');
    // The pair must actually belong together, or every send would fail at the push
    // service with an opaque 401 long after boot said everything was fine.
    const derived = createPublicKey(
      createPrivateKey({ key: { kty: 'EC', crv: 'P-256', x, y, d: privateKey }, format: 'jwk' }),
    ).export({ format: 'jwk' }) as { x?: string; y?: string };
    return derived.x !== x || derived.y !== y;
  } catch {
    return true;
  }
}

function webPushIssues(env: PushEnv): string[] {
  const publicKey = set(env.WEB_PUSH_VAPID_PUBLIC_KEY);
  const privateKey = set(env.WEB_PUSH_VAPID_PRIVATE_KEY);
  const subject = set(env.WEB_PUSH_VAPID_SUBJECT);
  const present = [publicKey, privateKey, subject].filter(Boolean).length;
  if (present === 0) return [];
  if (present < 3) {
    return [
      ...(publicKey ? [] : ['WEB_PUSH_VAPID_PUBLIC_KEY']),
      ...(privateKey ? [] : ['WEB_PUSH_VAPID_PRIVATE_KEY']),
      ...(subject ? [] : ['WEB_PUSH_VAPID_SUBJECT']),
    ];
  }
  const issues: string[] = [];
  if (vapidKeyPairIssues(publicKey!, privateKey!)) {
    issues.push('WEB_PUSH_VAPID_PUBLIC_KEY', 'WEB_PUSH_VAPID_PRIVATE_KEY');
  }
  if (!/^mailto:[^\s@]+@[^\s@]+$/.test(subject!) && !/^https:\/\/[^\s]+$/.test(subject!)) {
    issues.push('WEB_PUSH_VAPID_SUBJECT');
  }
  return issues;
}

/** Field names that are wrong; empty when push is off or fully configured. */
export function pushConfigIssues(env: PushEnv): string[] {
  const issues = [...fcmIssues(env), ...webPushIssues(env)];
  if (env.PUSH_RETRY_MAX_MS < env.PUSH_RETRY_BASE_MS) issues.push('PUSH_RETRY_MAX_MS');
  // A lease shorter than one send timeout would let a second replica reclaim a delivery
  // that is still being sent and double-notify the device.
  if (env.PUSH_LEASE_SECONDS * 1000 <= env.PUSH_TIMEOUT_MS) issues.push('PUSH_LEASE_SECONDS');
  return issues;
}

export function buildPushConfig(env: PushEnv): PushConfig {
  const projectId = set(env.FCM_PROJECT_ID);
  const publicKey = set(env.WEB_PUSH_VAPID_PUBLIC_KEY);
  return {
    fcm: projectId
      ? {
          projectId,
          clientEmail: set(env.FCM_CLIENT_EMAIL)!,
          privateKey: set(env.FCM_PRIVATE_KEY)!.replace(/\\n/g, '\n'),
        }
      : null,
    webPush: publicKey
      ? {
          publicKey,
          privateKey: set(env.WEB_PUSH_VAPID_PRIVATE_KEY)!,
          subject: set(env.WEB_PUSH_VAPID_SUBJECT)!,
        }
      : null,
    timeoutMs: env.PUSH_TIMEOUT_MS,
    batch: env.PUSH_BATCH,
    maxAttempts: env.PUSH_MAX_ATTEMPTS,
    ttlSeconds: env.PUSH_TTL_SECONDS,
    tickMs: env.PUSH_TICK_MS,
    leaseSeconds: env.PUSH_LEASE_SECONDS,
    retryBaseMs: env.PUSH_RETRY_BASE_MS,
    retryMaxMs: env.PUSH_RETRY_MAX_MS,
    maxDevicesPerUser: env.PUSH_MAX_DEVICES_PER_USER,
  };
}
