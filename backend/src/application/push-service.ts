import type pg from 'pg';
import type { PushConfig } from '../config/push-config.js';
import type { Principal } from '../domain/authorization.js';
import {
  PushSendError,
  isSafePushEndpoint,
  pushMessageFor,
  subscriptionFingerprint,
  type PushChannel,
  type PushMessage,
  type PushSubscriptionInput,
} from '../domain/push.js';
import { conflict, invalid } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { PushRepository, ClaimedDelivery } from '../infrastructure/repositories/push-repository.js';
import type { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { IntegrationSecret } from '../infrastructure/security/integration-secret.js';

/** Ports the composition root fills with the FCM / Web Push clients (fakes in tests). */
export interface FcmSender {
  send(token: string, message: PushMessage): Promise<void>;
}
export interface WebPushSender {
  send(subscription: { endpoint: string; keys: { p256dh: string; auth: string } }, message: PushMessage): Promise<void>;
}

export interface PushDispatchResult {
  sent: number;
  failed: number;
  dead: number;
  expired: number;
  removedDevices: number;
}

const CONCURRENCY = 10;

/**
 * Outside-app push: device registration for the signed-in account, and the dispatcher
 * that drains the delivery outbox NotificationRepository.insertMany fills. A channel
 * with no credentials configured accepts no registrations and claims no deliveries, so
 * an unconfigured installation behaves exactly as it did before push existed.
 */
export class PushService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly repo: PushRepository,
    private readonly notifications: NotificationRepository,
    private readonly secrets: IntegrationSecret,
    private readonly config: PushConfig,
    private readonly senders: { fcm: FcmSender | null; webpush: WebPushSender | null },
    private readonly random: () => number = Math.random,
  ) {}

  /** What a client needs before offering to register: which channels exist, and the VAPID public key. */
  configView(): {
    fcmConfigured: boolean;
    webPushConfigured: boolean;
    webPushPublicKey: string | null;
    fcm: { configured: boolean };
    webPush: { configured: boolean; publicKey: string | null };
    maxDevicesPerUser: number;
  } {
    return {
      fcmConfigured: this.config.fcm !== null,
      webPushConfigured: this.config.webPush !== null,
      webPushPublicKey: this.config.webPush?.publicKey ?? null,
      fcm: { configured: this.config.fcm !== null },
      webPush: {
        configured: this.config.webPush !== null,
        publicKey: this.config.webPush?.publicKey ?? null,
      },
      maxDevicesPerUser: this.config.maxDevicesPerUser,
    };
  }

  private assertChannelConfigured(channel: PushChannel): void {
    const configured = channel === 'fcm' ? this.config.fcm : this.config.webPush;
    if (!configured) throw conflict('Push notifications are not configured on this installation');
  }

  private validate(input: PushSubscriptionInput): void {
    if (input.channel === 'fcm') {
      if (!input.token || input.token.length > 4096 || /\s/.test(input.token)) {
        throw invalid('A valid device token is required', { token: 'invalid' });
      }
      return;
    }
    if (!isSafePushEndpoint(input.endpoint) || input.endpoint.length > 2048) {
      throw invalid('A valid push endpoint is required', { endpoint: 'invalid' });
    }
    const p256dh = Buffer.from(input.keys.p256dh, 'base64url');
    const auth = Buffer.from(input.keys.auth, 'base64url');
    if (p256dh.length !== 65 || p256dh[0] !== 0x04 || auth.length < 16 || auth.length > 64) {
      throw invalid('Valid push subscription keys are required', { keys: 'invalid' });
    }
  }

  /** Registers (or refreshes) one of the caller's own devices, sealed at rest. */
  async register(p: Principal, input: PushSubscriptionInput): Promise<{ id: string; channel: PushChannel }> {
    this.assertChannelConfigured(input.channel);
    this.validate(input);
    const fingerprint = subscriptionFingerprint(input);
    const sealed = this.secrets.seal(JSON.stringify(input));
    return withTransaction(this.pool, async (tx) => {
      await this.repo.lockUser(tx, p.id);
      const existing = await this.repo.findByFingerprint(tx, fingerprint);
      if (!existing || existing.userId !== p.id) {
        // A device moving accounts still counts against the new account's cap.
        if ((await this.repo.countForUser(tx, p.id)) >= this.config.maxDevicesPerUser) {
          throw invalid(`At most ${this.config.maxDevicesPerUser} devices can be registered`, {
            devices: 'limit',
          });
        }
      }
      const id = await this.repo.upsert(tx, {
        userId: p.id,
        channel: input.channel,
        fingerprint,
        sealed,
        platform: input.platform?.slice(0, 64) ?? null,
      });
      return { id, channel: input.channel };
    });
  }

  /** Removes one of the caller's own devices; a device of another account is untouched. */
  async unregister(p: Principal, input: PushSubscriptionInput): Promise<{ removed: boolean }> {
    const removed = await this.repo.removeOwn(this.pool, p.id, subscriptionFingerprint(input));
    return { removed };
  }

  /**
   * Sends the caller a test announcement through the same path every notification
   * takes, so a muted announcement honestly queues nothing and the counts say so.
   */
  async sendTest(p: Principal): Promise<{ notificationId: string | null; queuedDevices: number }> {
    return withTransaction(this.pool, async (tx) => {
      const inserted = await this.notifications.insertMany(tx, [
        {
          userId: p.id,
          documentId: null,
          event: 'announcement',
          payload: { title: 'Flow', body: 'Test notification', test: true },
        },
      ]);
      const notificationId = inserted[0]?.id ?? null;
      return {
        notificationId,
        queuedDevices: notificationId ? await this.repo.countDeliveries(tx, notificationId) : 0,
      };
    });
  }

  private configuredChannels(): PushChannel[] {
    const channels: PushChannel[] = [];
    if (this.senders.fcm) channels.push('fcm');
    if (this.senders.webpush) channels.push('webpush');
    return channels;
  }

  /** One dispatcher pass: expire stale work, claim a batch, send it, record outcomes. */
  async dispatchDue(): Promise<PushDispatchResult> {
    const result: PushDispatchResult = { sent: 0, failed: 0, dead: 0, expired: 0, removedDevices: 0 };
    result.expired = await this.repo.expireStale(this.pool, this.config.ttlSeconds);
    const claimed = await this.repo.claimDue(
      this.pool,
      this.configuredChannels(),
      this.config.batch,
      this.config.leaseSeconds,
    );
    for (let i = 0; i < claimed.length; i += CONCURRENCY) {
      const slice = claimed.slice(i, i + CONCURRENCY);
      const outcomes = await Promise.all(slice.map((d) => this.deliver(d)));
      for (const outcome of outcomes) result[outcome] += 1;
    }
    return result;
  }

  private async deliver(d: ClaimedDelivery): Promise<keyof PushDispatchResult> {
    const message = pushMessageFor(d.event, d.locale, {
      notificationId: d.notificationId,
      documentId: d.documentId,
    });
    try {
      const plain = this.secrets.open(d.sealed);
      if (!plain) throw new PushSendError('sealed_unreadable', false, true);
      const input = JSON.parse(plain) as PushSubscriptionInput;
      if (d.channel === 'fcm') {
        if (input.channel !== 'fcm' || !this.senders.fcm) throw new PushSendError('channel_mismatch', false, true);
        await this.senders.fcm.send(input.token, message);
      } else {
        if (input.channel !== 'webpush' || !this.senders.webpush) {
          throw new PushSendError('channel_mismatch', false, true);
        }
        await this.senders.webpush.send({ endpoint: input.endpoint, keys: input.keys }, message);
      }
      await this.repo.markSent(this.pool, d.deliveryId, d.leaseToken);
      return 'sent';
    } catch (err) {
      const failure =
        err instanceof PushSendError ? err : new PushSendError('send_failed', true);
      if (failure.invalidSubscription) {
        await this.repo.removeSubscription(this.pool, d.subscriptionId);
        return 'removedDevices';
      }
      const exhausted = !failure.retryable || d.attempts >= this.config.maxAttempts;
      if (exhausted) {
        await this.repo.markFailed(this.pool, d.deliveryId, d.leaseToken, failure.code, null);
        return 'dead';
      }
      const backoff = Math.min(
        this.config.retryMaxMs,
        this.config.retryBaseMs * 2 ** (d.attempts - 1),
      );
      const jittered = Math.round(backoff * (0.5 + this.random() / 2));
      const waitMs = Math.max(jittered, failure.retryAfterMs ?? 0);
      await this.repo.markFailed(
        this.pool,
        d.deliveryId,
        d.leaseToken,
        failure.code,
        new Date(Date.now() + waitMs),
      );
      return 'failed';
    }
  }
}
