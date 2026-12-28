/**
 * Quiet hours and snooze (#23), in pure form.
 *
 * A daily window in the account's own time zone during which push and the
 * realtime ping are held back; the notification row itself is still stored
 * and listed, so nothing is lost, it just does not interrupt. Snooze is the
 * same hold until one chosen moment. The SQL in the notification fan-out
 * mirrors `isQuietAt`/`quietUntil` so the push queue is delayed in the same
 * transaction that stores the notification; this module is the readable
 * statement of the rule and what the settings screen validates against.
 */

export interface QuietHours {
  enabled: boolean;
  /** Minutes after local midnight, 0..1439. */
  startMinute: number;
  endMinute: number;
  timeZone: string;
  snoozedUntil: Date | null;
  /** Digest batching window in minutes; 0 = immediate (the default). */
  digestMinutes: number;
}

/** The digest windows a person may pick (#23); 0 is off. */
export const DIGEST_MINUTES = [0, 60, 240, 720] as const;

/** Events that ask this person to decide are never batched into a digest. */
export const DIGEST_BYPASS_EVENTS: ReadonlySet<string> = new Set(['awaiting_action', 'step_escalated']);

export const QUIET_DEFAULTS: QuietHours = {
  enabled: false,
  startMinute: 22 * 60,
  endMinute: 7 * 60,
  timeZone: 'UTC',
  snoozedUntil: null,
  digestMinutes: 0,
};

/** True when the zone is one Intl (and therefore the settings screen) accepts. */
export function isTimeZone(value: string): boolean {
  if (!value || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** Minutes after local midnight at `now` in `timeZone`. */
export function localMinute(now: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return hour * 60 + minute;
}

/**
 * Is `minute` inside the window? A window whose end is not after its start
 * crosses midnight (22:00-07:00); equal start and end is an empty window,
 * never a whole quiet day.
 */
export function minuteInWindow(minute: number, startMinute: number, endMinute: number): boolean {
  if (startMinute === endMinute) return false;
  return startMinute < endMinute
    ? minute >= startMinute && minute < endMinute
    : minute >= startMinute || minute < endMinute;
}

export function isQuietAt(q: QuietHours, now: Date): boolean {
  if (q.snoozedUntil && q.snoozedUntil.getTime() > now.getTime()) return true;
  if (!q.enabled) return false;
  return minuteInWindow(localMinute(now, q.timeZone), q.startMinute, q.endMinute);
}

/**
 * When the hold lifts, or null when nothing is held. The push queue is
 * delayed to this moment rather than dropped, so a paper that arrived at
 * 23:00 still pings at 07:00 if it is still unread business.
 */
export function quietUntil(q: QuietHours, now: Date): Date | null {
  let until: Date | null = null;
  if (q.snoozedUntil && q.snoozedUntil.getTime() > now.getTime()) until = q.snoozedUntil;
  if (q.enabled && minuteInWindow(localMinute(now, q.timeZone), q.startMinute, q.endMinute)) {
    // Walk forward minute by minute to the window's end in local time. The
    // window is under a day of local minutes, but on a fall-back day those
    // minutes take over a day of real time (a repeated hour), so the cap
    // carries the largest clock shift on top of the day; walking stays
    // correct across a daylight-saving jump, where offset arithmetic is not.
    const probe = new Date(now.getTime());
    probe.setSeconds(0, 0);
    for (let i = 0; i < 1440 + 180; i += 1) {
      probe.setTime(probe.getTime() + 60_000);
      if (!minuteInWindow(localMinute(probe, q.timeZone), q.startMinute, q.endMinute)) break;
    }
    if (!until || probe.getTime() > until.getTime()) until = probe;
  }
  return until;
}

/**
 * When a batched (digest) notification may ping, or null when it goes at
 * once: digest off, or an event that asks this person to decide. The
 * boundary is the next multiple of the window after local midnight in the
 * account's zone, so everyone on hourly digest is pinged on the hour.
 * Mirrored in the fan-out SQL (notification-quiet-hours.ts).
 */
export function digestUntil(q: QuietHours, event: string, now: Date): Date | null {
  if (!q.digestMinutes || DIGEST_BYPASS_EVENTS.has(event)) return null;
  const probe = new Date(now.getTime());
  probe.setSeconds(0, 0);
  // Walk minute by minute like quietUntil: one window of local minutes,
  // plus the largest clock shift, since a fall-back day stretches the real
  // wait past the window (720 local minutes can take 750 real ones).
  for (let i = 0; i < Math.max(q.digestMinutes, 1440) + 180; i += 1) {
    probe.setTime(probe.getTime() + 60_000);
    if (localMinute(probe, q.timeZone) % q.digestMinutes === 0) return probe;
  }
  return probe;
}

/** The later of the quiet/snooze hold and the digest boundary. */
export function holdUntil(q: QuietHours, event: string, now: Date): Date | null {
  const quiet = quietUntil(q, now);
  const digest = digestUntil(q, event, now);
  if (!quiet) return digest;
  if (!digest) return quiet;
  return quiet.getTime() >= digest.getTime() ? quiet : digest;
}
