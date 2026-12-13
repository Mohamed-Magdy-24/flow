/** Deadline arithmetic and the two questions a screen asks about a due date. Pure, no I/O. */

import { MS_PER_MINUTE } from '../shared/constants.js';

export const MINUTES_PER_HOUR = 60;

export type DeadlineKind = 'resubmit' | 'step';
/** How a deadline ended: it was met, or the paper moved on and the deadline no longer applies. */
export type DeadlineOutcome = 'met' | 'superseded';

export interface DeadlineWindow {
  /** Hours the writer has to fix a returned paper and send it back. */
  readonly resubmitHours: number;
  /** How long before a deadline the person who owes it is reminded. */
  readonly remindHours: number;
}

/** The instant a window that opens now closes. Hours are whole and positive; a window never opens closed. */
export function dueAt(start: Date, hours: number): Date {
  if (!Number.isFinite(hours) || hours <= 0) throw new Error(`Deadline hours must be a positive number, got ${hours}`);
  return new Date(start.getTime() + hours * MINUTES_PER_HOUR * MS_PER_MINUTE);
}

export function isOverdue(due: Date, now: Date): boolean {
  return due.getTime() < now.getTime();
}

/** Whole hours still left; negative once the deadline has passed, so a screen can say how late it is. */
export function hoursLeft(due: Date, now: Date): number {
  return Math.floor((due.getTime() - now.getTime()) / (MINUTES_PER_HOUR * MS_PER_MINUTE));
}

/** Whether a deadline is close enough to remind the person who owes it. */
export function isDueSoon(due: Date, now: Date, remindHours: number): boolean {
  return !isOverdue(due, now) && hoursLeft(due, now) <= remindHours;
}
