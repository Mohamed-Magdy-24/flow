import type { Db } from '../db/pool.js';
import type { PushChannel } from '../../domain/push.js';

export interface ClaimedDelivery {
  deliveryId: string;
  leaseToken: string;
  channel: PushChannel;
  subscriptionId: string;
  sealed: string;
  notificationId: string;
  documentId: string | null;
  event: string;
  locale: 'en' | 'ar';
  attempts: number;
}

/**
 * Push subscriptions and the delivery outbox. NotificationRepository.insertMany writes
 * the delivery rows; this repository owns registration, claiming and outcomes. Every
 * outcome write is fenced by the claim's lease token, so a dispatcher that lost its
 * lease mid-send can never overwrite the replica that reclaimed the delivery.
 */
export class PushRepository {
  /** Serializes one account's registrations so the device cap cannot be raced past. */
  async lockUser(db: Db, userId: string): Promise<void> {
    await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`push:${userId}`]);
  }

  async countForUser(db: Db, userId: string): Promise<number> {
    const r = await db.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM push_subscriptions WHERE user_id = $1',
      [userId],
    );
    return r.rows[0]?.n ?? 0;
  }

  async findByFingerprint(db: Db, fingerprint: string): Promise<{ id: string; userId: string } | null> {
    const r = await db.query<{ id: string; user_id: string }>(
      'SELECT id, user_id FROM push_subscriptions WHERE fingerprint = $1',
      [fingerprint],
    );
    return r.rows[0] ? { id: r.rows[0].id, userId: r.rows[0].user_id } : null;
  }

  /**
   * Registers a device, or refreshes its row when the same token/endpoint registers
   * again — including under a different account on a shared device, where the row moves
   * to the account now signed in so the previous account stops receiving its pushes.
   */
  async upsert(
    db: Db,
    input: { userId: string; channel: PushChannel; fingerprint: string; sealed: string; platform: string | null },
  ): Promise<string> {
    const r = await db.query<{ id: string }>(
      `INSERT INTO push_subscriptions (user_id, channel, fingerprint, sealed, platform)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (fingerprint) DO UPDATE
         SET user_id = EXCLUDED.user_id, channel = EXCLUDED.channel, sealed = EXCLUDED.sealed,
             platform = EXCLUDED.platform, updated_at = now(), last_seen_at = now()
       RETURNING id`,
      [input.userId, input.channel, input.fingerprint, input.sealed, input.platform],
    );
    return r.rows[0]!.id;
  }

  /** Removes the caller's own device only; another account's row is untouched. */
  async removeOwn(db: Db, userId: string, fingerprint: string): Promise<boolean> {
    const r = await db.query('DELETE FROM push_subscriptions WHERE user_id = $1 AND fingerprint = $2', [
      userId,
      fingerprint,
    ]);
    return (r.rowCount ?? 0) > 0;
  }

  /** Deletes a device the provider says is gone; its queued deliveries cascade away. */
  async removeSubscription(db: Db, subscriptionId: string): Promise<void> {
    await db.query('DELETE FROM push_subscriptions WHERE id = $1', [subscriptionId]);
  }

  async countDeliveries(db: Db, notificationId: string): Promise<number> {
    const r = await db.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM push_deliveries WHERE notification_id = $1',
      [notificationId],
    );
    return r.rows[0]?.n ?? 0;
  }

  /** Deliveries past their useful life expire unsent; terminal rows are pruned after a month. */
  async expireStale(db: Db, ttlSeconds: number): Promise<number> {
    const r = await db.query(
      `UPDATE push_deliveries SET status = 'expired', lease_until = NULL, lease_token = NULL, updated_at = now()
        WHERE status IN ('pending', 'sending')
          AND (expires_at <= now() OR created_at <= now() - ($1::int * interval '1 second'))
          AND (status = 'pending' OR lease_until IS NULL OR lease_until <= now())`,
      [ttlSeconds],
    );
    await db.query(
      `DELETE FROM push_deliveries WHERE id IN (
         SELECT id FROM push_deliveries
          WHERE status IN ('sent', 'dead', 'expired') AND updated_at <= now() - interval '30 days'
          LIMIT 1000)`,
    );
    return r.rowCount ?? 0;
  }

  /**
   * Claims due deliveries for the configured channels only, oldest first. A delivery
   * whose sender died mid-send (lease lapsed) is claimable again; SKIP LOCKED keeps
   * replicas out of each other's batches even without the job lock.
   */
  async claimDue(
    db: Db,
    channels: PushChannel[],
    batch: number,
    leaseSeconds: number,
  ): Promise<ClaimedDelivery[]> {
    if (channels.length === 0) return [];
    const r = await db.query(
      `WITH due AS (
         SELECT id FROM push_deliveries
          WHERE channel = ANY($1::text[])
            AND next_attempt_at <= now() AND expires_at > now()
            AND (status = 'pending' OR (status = 'sending' AND (lease_until IS NULL OR lease_until <= now())))
          ORDER BY next_attempt_at, created_at
          LIMIT $2
          FOR UPDATE SKIP LOCKED
       ),
       claimed AS (
         UPDATE push_deliveries d
            SET status = 'sending', attempts = d.attempts + 1,
                lease_token = gen_random_uuid(),
                lease_until = now() + ($3::int * interval '1 second'),
                updated_at = now()
           FROM due WHERE d.id = due.id
         RETURNING d.id, d.lease_token, d.channel, d.subscription_id, d.notification_id, d.attempts
       )
       SELECT c.id AS delivery_id, c.lease_token, c.channel, c.subscription_id, c.attempts,
              s.sealed, n.id AS notification_id, n.document_id, n.event, u.locale
         FROM claimed c
         JOIN push_subscriptions s ON s.id = c.subscription_id
         JOIN notifications n ON n.id = c.notification_id
         JOIN users u ON u.id = n.user_id
        ORDER BY c.id`,
      [channels, batch, leaseSeconds],
    );
    return r.rows.map((x) => ({
      deliveryId: x.delivery_id as string,
      leaseToken: x.lease_token as string,
      channel: x.channel as PushChannel,
      subscriptionId: x.subscription_id as string,
      sealed: x.sealed as string,
      notificationId: x.notification_id as string,
      documentId: (x.document_id as string | null) ?? null,
      event: x.event as string,
      locale: x.locale === 'ar' ? 'ar' : 'en',
      attempts: x.attempts as number,
    }));
  }

  async markSent(db: Db, deliveryId: string, leaseToken: string): Promise<void> {
    await db.query(
      `UPDATE push_deliveries
          SET status = 'sent', sent_at = now(), last_error = NULL,
              lease_until = NULL, lease_token = NULL, updated_at = now()
        WHERE id = $1 AND lease_token = $2`,
      [deliveryId, leaseToken],
    );
  }

  /** Schedules the next attempt, or dead-letters when `nextAttemptAt` is null. */
  async markFailed(
    db: Db,
    deliveryId: string,
    leaseToken: string,
    code: string,
    nextAttemptAt: Date | null,
  ): Promise<void> {
    await db.query(
      `UPDATE push_deliveries
          SET status = CASE WHEN $4::timestamptz IS NULL THEN 'dead' ELSE 'pending' END,
              next_attempt_at = COALESCE($4::timestamptz, next_attempt_at),
              last_error = $3, lease_until = NULL, lease_token = NULL, updated_at = now()
        WHERE id = $1 AND lease_token = $2`,
      [deliveryId, leaseToken, code.slice(0, 200), nextAttemptAt],
    );
  }
}
