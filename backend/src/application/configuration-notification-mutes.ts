import type pg from 'pg';
import {
  notificationMuteKey, UNMUTEABLE_BY_FILE, type ConfigNotificationMute,
} from '../domain/configuration-operations.js';
import { travelRefs, type RecordChange } from './configuration-travel-refs.js';

/**
 * Notification mutes in the configuration file (#59), recorded
 * under the notification_prefs entity beside quiet hours. Mutes
 * are additive — a file can mute, never unmute — land only for an
 * account this installation has, and the security-critical events
 * (awaiting action, escalation, break-glass, access/privilege
 * alerts) never travel in either direction.
 */
export async function exportNotificationMutes(pool: pg.Pool): Promise<ConfigNotificationMute[]> {
  const r = await pool.query(
    `SELECT lower(u.email) AS email, m.event
       FROM notification_mutes m
       JOIN users u ON u.id = m.user_id AND u.status = 'active'
      ORDER BY lower(u.email), m.event`,
  );
  return r.rows
    .map((x) => ({ email: x.email as string, event: x.event as ConfigNotificationMute['event'] }))
    .filter((m) => !UNMUTEABLE_BY_FILE.has(m.event));
}

export async function applyNotificationMutes(
  tx: pg.PoolClient,
  mutes: readonly ConfigNotificationMute[],
  record: RecordChange<'notification_prefs'>,
  warnings: string[],
): Promise<void> {
  if (mutes.length === 0) return;
  const refs = await travelRefs(tx);
  for (const mute of mutes) {
    const key = notificationMuteKey(mute);
    if (UNMUTEABLE_BY_FILE.has(mute.event)) {
      warnings.push(`Notification mute ${key} skipped: a configuration file cannot mute that event`);
      record('notification_prefs', key, 'skipped', { reason: 'critical event' });
      continue;
    }
    const userId = refs.userIdByEmail.get(mute.email);
    if (!userId) {
      warnings.push(`Notification mute ${key} skipped: this installation has no such account`);
      record('notification_prefs', key, 'skipped', { reason: 'unknown account' });
      continue;
    }
    // Additive only: a file mutes, it never unmutes.
    const landed = await tx.query(
      'INSERT INTO notification_mutes (user_id, event) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING event',
      [userId, mute.event],
    );
    record('notification_prefs', key, landed.rows.length ? 'created' : 'unchanged');
  }
}
