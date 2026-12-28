import type { Db } from '../db/pool.js';

/** Quiet hours + snooze storage (#23); enforcement is in the fan-out SQL. */
export interface QuietHoursRow {
  enabled: boolean;
  startMinute: number;
  endMinute: number;
  timeZone: string;
  snoozedUntil: string | null;
  digestMinutes: number;
}

export async function readQuietHours(db: Db, userId: string): Promise<QuietHoursRow> {
  const r = await db.query(
    'SELECT enabled, start_minute, end_minute, time_zone, snoozed_until, digest_minutes FROM notification_quiet_hours WHERE user_id = $1',
    [userId],
  );
  const row = r.rows[0];
  return row
    ? {
        enabled: row.enabled,
        startMinute: row.start_minute,
        endMinute: row.end_minute,
        timeZone: row.time_zone,
        snoozedUntil: row.snoozed_until ? new Date(row.snoozed_until).toISOString() : null,
        digestMinutes: row.digest_minutes ?? 0,
      }
    : { enabled: false, startMinute: 1320, endMinute: 420, timeZone: 'UTC', snoozedUntil: null, digestMinutes: 0 };
}

export async function writeQuietHours(
  db: Db,
  userId: string,
  q: { enabled: boolean; startMinute: number; endMinute: number; timeZone: string; digestMinutes?: number },
): Promise<void> {
  // digestMinutes is optional so a client that does not offer the digest
  // choice (mobile today) keeps the stored window instead of resetting it.
  await db.query(
    `INSERT INTO notification_quiet_hours (user_id, enabled, start_minute, end_minute, time_zone, digest_minutes)
     VALUES ($1, $2, $3, $4, $5, coalesce($6, 0))
     ON CONFLICT (user_id) DO UPDATE SET enabled = $2, start_minute = $3, end_minute = $4, time_zone = $5,
       digest_minutes = coalesce($6, notification_quiet_hours.digest_minutes), updated_at = now()`,
    [userId, q.enabled, q.startMinute, q.endMinute, q.timeZone, q.digestMinutes ?? null],
  );
}

export async function writeSnooze(db: Db, userId: string, until: Date | null): Promise<void> {
  await db.query(
    `INSERT INTO notification_quiet_hours (user_id, snoozed_until) VALUES ($1, $2)
     ON CONFLICT (user_id) DO UPDATE SET snoozed_until = $2, updated_at = now()`,
    [userId, until],
  );
}

/**
 * The fan-out's hold calculation, as a CTE over `inserted`: `hold_until` is
 * when push and the realtime ping may go out, mirroring domain/quiet-hours.ts
 * (a snooze moment, or the end of today's/tonight's local window).
 */
export const QUIET_HOLD_CTE = `held AS (
  SELECT i.id, i.user_id,
         GREATEST(
           CASE WHEN q.snoozed_until > now() THEN q.snoozed_until END,
           CASE WHEN q.enabled AND q.start_minute <> q.end_minute AND (
                  (q.start_minute < q.end_minute AND x.lm >= q.start_minute AND x.lm < q.end_minute)
                  OR (q.start_minute > q.end_minute AND (x.lm >= q.start_minute OR x.lm < q.end_minute)))
                THEN ((date_trunc('day', now() AT TIME ZONE q.time_zone)
                       + make_interval(mins => q.end_minute)
                       + CASE WHEN q.start_minute > q.end_minute AND x.lm >= q.start_minute
                              THEN interval '1 day' ELSE interval '0' END)
                      AT TIME ZONE q.time_zone)
           END,
           -- Digest (#23): non-urgent events wait for the next local
           -- boundary; a paper awaiting this person never batches.
           CASE WHEN coalesce(q.digest_minutes, 0) > 0
                     AND i.event NOT IN ('awaiting_action', 'step_escalated')
                THEN ((date_trunc('day', now() AT TIME ZONE coalesce(q.time_zone, 'UTC'))
                       + make_interval(mins => ((x.lm / q.digest_minutes) + 1) * q.digest_minutes))
                      AT TIME ZONE coalesce(q.time_zone, 'UTC'))
           END
         ) AS hold_until
    FROM inserted i
    LEFT JOIN notification_quiet_hours q ON q.user_id = i.user_id
    CROSS JOIN LATERAL (
      SELECT (EXTRACT(HOUR FROM now() AT TIME ZONE coalesce(q.time_zone, 'UTC')) * 60
              + EXTRACT(MINUTE FROM now() AT TIME ZONE coalesce(q.time_zone, 'UTC')))::int AS lm
    ) x
),`;
