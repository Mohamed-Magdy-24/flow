import { describe, expect, it } from 'vitest';
import { dueAt, hoursLeft, isDueSoon, isOverdue } from '../../src/domain/deadline.js';

const at = (iso: string) => new Date(iso);

describe('deadline arithmetic', () => {
  it('counts a window from the moment it opens, so two papers opened apart never share one instant', () => {
    const first = dueAt(at('2026-12-13T08:00:00Z'), 72);
    const second = dueAt(at('2026-12-13T08:00:01Z'), 72);
    expect(first.toISOString()).toBe('2026-12-16T08:00:00.000Z');
    expect(second.getTime() - first.getTime()).toBe(1_000);
  });

  it('refuses a window that would open already closed', () => {
    expect(() => dueAt(new Date(), 0)).toThrow(/positive/);
    expect(() => dueAt(new Date(), -3)).toThrow(/positive/);
    expect(() => dueAt(new Date(), Number.NaN)).toThrow(/positive/);
  });

  it('reports lateness in whole hours, negative once the date has passed', () => {
    const due = at('2026-12-16T08:00:00Z');
    expect(hoursLeft(due, at('2026-12-15T08:00:00Z'))).toBe(24);
    expect(hoursLeft(due, at('2026-12-16T07:30:00Z'))).toBe(0);
    expect(hoursLeft(due, at('2026-12-16T10:00:00Z'))).toBe(-2);
    expect(isOverdue(due, at('2026-12-16T07:59:59Z'))).toBe(false);
    expect(isOverdue(due, at('2026-12-16T08:00:01Z'))).toBe(true);
  });

  it('reminds inside the reminder window only, and never once the date has passed', () => {
    const due = at('2026-12-16T08:00:00Z');
    expect(isDueSoon(due, at('2026-12-14T08:00:00Z'), 12)).toBe(false);
    expect(isDueSoon(due, at('2026-12-16T00:00:00Z'), 12)).toBe(true);
    expect(isDueSoon(due, at('2026-12-16T08:00:00Z'), 12)).toBe(true);
    expect(isDueSoon(due, at('2026-12-16T09:00:00Z'), 12)).toBe(false);
  });
});
