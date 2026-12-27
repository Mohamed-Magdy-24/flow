import { PushSendError, pushMessageFor, type PushMessage, type PushSubscriptionInput } from '../../domain/push.js';
import type { ClaimedDelivery } from '../../infrastructure/repositories/push-repository.js';
import { PushService } from './part_0.js';

const __proto_PushService_deliver: PushService['deliver'] = async function(this: PushService, d: ClaimedDelivery) {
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
  };
try { PushService.prototype.deliver = __proto_PushService_deliver; } catch { queueMicrotask(() => { PushService.prototype.deliver = __proto_PushService_deliver; }); }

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

export const CONCURRENCY = 10;
