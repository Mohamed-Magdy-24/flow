import { z } from 'zod';
import { PUSH_DEFAULTS } from '../push-config.js';
import { optionalInt } from './env-defaults.js';
export const pushSchemaFields = {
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
};
