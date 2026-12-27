import type pg from 'pg';
import type { PushConfig } from '../../config/push-config.js';
import type { Principal } from '../../domain/authorization.js';
import { isSafePushEndpoint, subscriptionFingerprint, type PushChannel, type PushSubscriptionInput } from '../../domain/push.js';
import { conflict, invalid } from '../../shared/errors.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { PushRepository, ClaimedDelivery } from '../../infrastructure/repositories/push-repository.js';
import type { NotificationRepository } from '../../infrastructure/repositories/notification-repository.js';
import type { IntegrationSecret } from '../../infrastructure/security/integration-secret.js';
import { CONCURRENCY } from './part_1.js';
import type { FcmSender, WebPushSender, PushDispatchResult } from './part_1.js';

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
export class PushService {
constructor(
     readonly pool: pg.Pool,
     readonly repo: PushRepository,
     readonly notifications: NotificationRepository,
     readonly secrets: IntegrationSecret,
     readonly config: PushConfig,
     readonly senders: { fcm: FcmSender | null; webpush: WebPushSender | null },
     readonly random: () => number = Math.random,
  ) {}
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
 assertChannelConfigured(channel: PushChannel): void {
    const configured = channel === 'fcm' ? this.config.fcm : this.config.webPush;
    if (!configured) throw conflict('Push notifications are not configured on this installation');
  }
 validate(input: PushSubscriptionInput): void {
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
async unregister(p: Principal, input: PushSubscriptionInput): Promise<{ removed: boolean }> {
    const removed = await this.repo.removeOwn(this.pool, p.id, subscriptionFingerprint(input));
    return { removed };
  }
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
 configuredChannels(): PushChannel[] {
    const channels: PushChannel[] = [];
    if (this.senders.fcm) channels.push('fcm');
    if (this.senders.webpush) channels.push('webpush');
    return channels;
  }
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
}
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
export interface PushService {
  deliver(d: ClaimedDelivery): Promise<keyof PushDispatchResult>;
}
