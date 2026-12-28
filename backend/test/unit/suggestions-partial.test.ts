import { describe, expect, it } from 'vitest';
import { digestUntil, holdUntil, isQuietAt, isTimeZone, minuteInWindow, quietUntil, type QuietHours } from '../../src/domain/quiet-hours.js';
import { paperForecast } from '../../src/domain/paper-forecast.js';

const quiet = (patch: Partial<QuietHours>): QuietHours => ({
  enabled: true, startMinute: 22 * 60, endMinute: 7 * 60, timeZone: 'UTC', snoozedUntil: null, digestMinutes: 0, ...patch,
});

describe('quiet hours (#23)', () => {
  it('a window crossing midnight holds the night, not the day', () => {
    expect(minuteInWindow(23 * 60, 22 * 60, 7 * 60)).toBe(true);
    expect(minuteInWindow(3 * 60, 22 * 60, 7 * 60)).toBe(true);
    expect(minuteInWindow(12 * 60, 22 * 60, 7 * 60)).toBe(false);
    expect(minuteInWindow(7 * 60, 22 * 60, 7 * 60)).toBe(false);
    expect(minuteInWindow(600, 600, 600)).toBe(false);
  });

  it('reads the window in the account time zone and lifts at its end', () => {
    // 21:30 UTC is 23:30 in Cairo (UTC+2): inside 22:00-07:00 there.
    const now = new Date('2026-12-27T21:30:00Z');
    const cairo = quiet({ timeZone: 'Africa/Cairo' });
    expect(isQuietAt(cairo, now)).toBe(true);
    expect(isQuietAt(quiet({}), now)).toBe(false);
    expect(quietUntil(cairo, now)?.toISOString()).toBe('2026-12-28T05:00:00.000Z');
  });

  it('snooze holds even with quiet hours off, and the later hold wins', () => {
    const now = new Date('2026-12-27T12:00:00Z');
    const snoozed = quiet({ enabled: false, snoozedUntil: new Date('2026-12-27T13:00:00Z') });
    expect(isQuietAt(snoozed, now)).toBe(true);
    expect(quietUntil(snoozed, now)?.toISOString()).toBe('2026-12-27T13:00:00.000Z');
    expect(isQuietAt(snoozed, new Date('2026-12-27T13:00:01Z'))).toBe(false);
    expect(quietUntil(quiet({ enabled: false }), now)).toBeNull();
  });

  it('digest batches non-urgent events to the next local boundary, never a decision', () => {
    const now = new Date('2026-12-27T10:20:00Z');
    const hourly = quiet({ enabled: false, digestMinutes: 60 });
    expect(digestUntil(hourly, 'approved', now)?.toISOString()).toBe('2026-12-27T11:00:00.000Z');
    expect(digestUntil(hourly, 'awaiting_action', now)).toBeNull();
    expect(digestUntil(hourly, 'step_escalated', now)).toBeNull();
    expect(digestUntil(quiet({ enabled: false }), 'approved', now)).toBeNull();
    // 4-hourly in Cairo (UTC+2): 06:20Z is 08:20 local, next boundary 12:00 local = 10:00Z.
    const cairo = quiet({ enabled: false, digestMinutes: 240, timeZone: 'Africa/Cairo' });
    expect(digestUntil(cairo, 'approved', new Date('2026-12-27T06:20:00Z'))?.toISOString())
      .toBe('2026-12-27T10:00:00.000Z');
    // Quiet hours later than the digest boundary win.
    const night = quiet({ digestMinutes: 60 });
    expect(holdUntil(night, 'approved', new Date('2026-12-27T23:20:00Z'))?.toISOString())
      .toBe('2026-12-28T07:00:00.000Z');
    expect(holdUntil(hourly, 'approved', now)?.toISOString()).toBe('2026-12-27T11:00:00.000Z');
  });

  it('validates time zones', () => {
    expect(isTimeZone('Africa/Cairo')).toBe(true);
    expect(isTimeZone('Not/AZone')).toBe(false);
    expect(isTimeZone('')).toBe(false);
  });
});

describe('paper forecast (#21)', () => {
  const now = new Date('2026-12-27T12:00:00Z');

  it('sums what is left of this stage and the medians of the rest', () => {
    const f = paperForecast({
      now, currentStep: 2, totalSteps: 3, waitingHours: 4,
      history: [
        { stepNo: 1, medianHours: 10, samples: 5 },
        { stepNo: 2, medianHours: 10, samples: 5 },
        { stepNo: 3, medianHours: 20, samples: 2 },
      ],
    });
    expect(f?.remainingHours).toBe(26);
    expect(f?.estimatedAt).toBe('2026-12-28T14:00:00.000Z');
    expect(f?.samples).toBe(12);
  });

  it('a stage with no history falls back to the cycle median, never to zero', () => {
    const f = paperForecast({
      now, currentStep: 1, totalSteps: 2, waitingHours: 100,
      history: [{ stepNo: 1, medianHours: 8, samples: 4 }],
    });
    // Current stage already waited past its median: 0 left there, 8 for stage 2.
    expect(f?.remainingHours).toBe(8);
    expect(f?.stages[1]).toEqual({ stepNo: 2, medianHours: 8, samples: 0 });
  });

  it('no decided stage means no forecast, not an invented date', () => {
    expect(paperForecast({ now, currentStep: 1, totalSteps: 2, waitingHours: 0, history: [] })).toBeNull();
    expect(paperForecast({ now, currentStep: 3, totalSteps: 2, waitingHours: 0, history: [{ stepNo: 1, medianHours: 1, samples: 1 }] })).toBeNull();
  });
});
