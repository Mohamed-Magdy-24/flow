import { describe, expect, it } from 'vitest';
import {
  digestUntil, holdUntil, isQuietAt, isTimeZone, localMinute, minuteInWindow, quietUntil,
  type QuietHours,
} from '../../src/domain/quiet-hours.js';
import { noticeSummary, paperProgress, stageNoticePayload } from '../../src/domain/paper-progress.js';

/**
 * The branches the first #23 tests did not reach: same-day windows, the
 * snooze/quiet/digest precedence in every direction, clock-change days
 * (where local minutes and real minutes disagree), and a summary cut that
 * must never leave half a character in the payload.
 */
const quiet = (patch: Partial<QuietHours>): QuietHours => ({
  enabled: true, startMinute: 22 * 60, endMinute: 7 * 60, timeZone: 'UTC',
  snoozedUntil: null, digestMinutes: 0, ...patch,
});
const at = (iso: string) => new Date(iso);

describe('quiet window shapes', () => {
  it('a same-day window is start-inclusive and end-exclusive', () => {
    expect(minuteInWindow(13 * 60, 13 * 60, 14 * 60)).toBe(true);
    expect(minuteInWindow(14 * 60, 13 * 60, 14 * 60)).toBe(false);
    expect(minuteInWindow(12 * 60 + 59, 13 * 60, 14 * 60)).toBe(false);
    expect(minuteInWindow(22 * 60, 22 * 60, 7 * 60)).toBe(true);
  });

  it('reads local minutes in a zone whose offset is not whole hours', () => {
    // Asia/Kathmandu is UTC+5:45, so 04:35Z is 10:20 there.
    expect(localMinute(at('2026-12-27T04:35:00Z'), 'Asia/Kathmandu')).toBe(10 * 60 + 20);
    expect(localMinute(at('2026-12-27T23:59:00Z'), 'UTC')).toBe(23 * 60 + 59);
  });

  it('rejects empty and over-long zone names, accepts UTC', () => {
    expect(isTimeZone('UTC')).toBe(true);
    expect(isTimeZone('A'.repeat(65))).toBe(false);
    expect(isTimeZone('Africa/Cairo ')).toBe(false);
  });

  it('a snooze ending exactly now no longer holds; a past one never did', () => {
    const now = at('2026-12-27T12:00:00Z');
    expect(isQuietAt(quiet({ enabled: false, snoozedUntil: now }), now)).toBe(false);
    expect(quietUntil(quiet({ enabled: false, snoozedUntil: at('2026-12-27T11:00:00Z') }), now)).toBeNull();
  });

  it('the later of snooze and window end wins, in both directions', () => {
    const now = at('2026-12-27T23:00:00Z'); // inside 22:00-07:00 UTC, lifts 07:00Z
    expect(quietUntil(quiet({ snoozedUntil: at('2026-12-28T09:00:00Z') }), now)?.toISOString())
      .toBe('2026-12-28T09:00:00.000Z');
    expect(quietUntil(quiet({ snoozedUntil: at('2026-12-28T01:00:00Z') }), now)?.toISOString())
      .toBe('2026-12-28T07:00:00.000Z');
  });

  it('a same-day window lifts at its end today, seconds do not leak in', () => {
    const lunch = quiet({ startMinute: 13 * 60, endMinute: 14 * 60 });
    expect(quietUntil(lunch, at('2026-12-27T13:20:45Z'))?.toISOString()).toBe('2026-12-27T14:00:00.000Z');
    expect(quietUntil(lunch, at('2026-12-27T12:00:00Z'))).toBeNull();
  });
});

describe('clock-change days', () => {
  // America/New_York falls back 2026-11-01 (02:00 EDT -> 01:00 EST) and
  // springs forward 2026-03-08 (02:00 EST -> 03:00 EDT).
  it('a 12-hour digest on fall-back day waits the real 12.5 hours to noon', () => {
    const q = quiet({ enabled: false, digestMinutes: 720, timeZone: 'America/New_York' });
    // 00:30 EDT; the next boundary is 12:00 EST = 17:00Z, not 11:30 EST.
    expect(digestUntil(q, 'approved', at('2026-11-01T04:30:00Z'))?.toISOString())
      .toBe('2026-11-01T17:00:00.000Z');
  });

  it('a near-whole-day quiet window on fall-back day lifts at its local end', () => {
    const q = quiet({ startMinute: 0, endMinute: 1439, timeZone: 'America/New_York' });
    // 00:01 EDT; 23:59 EST that night is 2026-11-02T04:59Z, still quiet before it.
    const until = quietUntil(q, at('2026-11-01T04:01:00Z'));
    expect(until?.toISOString()).toBe('2026-11-02T04:59:00.000Z');
    expect(isQuietAt(q, at('2026-11-02T04:30:00Z'))).toBe(true);
  });

  it('a digest boundary the spring jump skips lands on the first real hour', () => {
    const q = quiet({ enabled: false, digestMinutes: 60, timeZone: 'America/New_York' });
    // 01:20 EST; 02:00 never happens, so the ping goes at 03:00 EDT = 07:00Z.
    expect(digestUntil(q, 'approved', at('2026-03-08T06:20:00Z'))?.toISOString())
      .toBe('2026-03-08T07:00:00.000Z');
  });
});

describe('digest precedence', () => {
  it('exactly on a boundary waits for the next one, never pings at once', () => {
    const q = quiet({ enabled: false, digestMinutes: 60 });
    expect(digestUntil(q, 'approved', at('2026-12-27T10:00:00Z'))?.toISOString())
      .toBe('2026-12-27T11:00:00.000Z');
  });

  it('the digest boundary wins when it is later than the quiet end', () => {
    // Quiet 22:00-07:10, 12-hour digest: arriving 06:50, the boundary is
    // noon, after the 07:10 lift, so noon is when the ping may go.
    const q = quiet({ endMinute: 7 * 60 + 10, digestMinutes: 720 });
    expect(holdUntil(q, 'approved', at('2026-12-28T06:50:00Z'))?.toISOString())
      .toBe('2026-12-28T12:00:00.000Z');
  });

  it('a decision event skips the digest but quiet hours still hold it', () => {
    const q = quiet({ digestMinutes: 60 });
    expect(holdUntil(q, 'awaiting_action', at('2026-12-27T23:20:00Z'))?.toISOString())
      .toBe('2026-12-28T07:00:00.000Z');
    expect(holdUntil(quiet({ enabled: false }), 'approved', at('2026-12-27T12:00:00Z'))).toBeNull();
  });
});

describe('stage notice payload', () => {
  it('a paper with no number or summary still carries the stage, and never an amount', () => {
    const payload = stageNoticePayload({ typeCode: 'PR', step: 1, totalSteps: 3, number: null, summary: undefined });
    expect(payload).toEqual({ typeCode: 'PR', step: 1, totalSteps: 3, number: '', summary: '' });
    expect(Object.keys(payload)).not.toContain('amount');
  });

  it('a summary exactly at the limit is kept whole; one over is cut with an ellipsis', () => {
    expect(noticeSummary('x'.repeat(140))).toBe('x'.repeat(140));
    expect(noticeSummary('x'.repeat(141))).toBe(`${'x'.repeat(139)}…`);
    expect(noticeSummary('  a\t b\n\nc  ')).toBe('a b c');
    expect(noticeSummary('abc', 0)).toBe('');
  });

  it('cutting never splits a surrogate pair into a broken character', () => {
    const cut = noticeSummary(`${'x'.repeat(138)}😀y`);
    expect(cut.endsWith('…')).toBe(true);
    expect(cut).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
    expect(cut.length).toBeLessThanOrEqual(140);
  });

  it('progress clamps a step past the end and reads a paid paper as finished', () => {
    const now = at('2026-12-27T12:00:00Z');
    expect(paperProgress({ status: 'IN_REVIEW', currentStep: 9, totalSteps: 5, deadlineDueAt: null, now }).stage).toBe(5);
    expect(paperProgress({ status: 'PAID', currentStep: null, totalSteps: 0, deadlineDueAt: null, now }))
      .toMatchObject({ stage: 0, total: 0, percent: 100 });
    expect(paperProgress({ status: 'IN_REVIEW', currentStep: null, totalSteps: 5, deadlineDueAt: now, now }))
      .toMatchObject({ stage: 0, percent: 0, daysLeft: 0, overdue: false });
  });
});
