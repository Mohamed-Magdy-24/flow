/**
 * Recurring papers (#54): when the next copy of a paper falls due. Cadences are calendar ones a
 * factory actually uses — weekly, monthly on the same day (clamped to the month's last day),
 * quarterly, yearly — computed in UTC so the sweep and the tests agree on one answer.
 */

export type RecurringCadence = 'weekly' | 'monthly' | 'quarterly' | 'yearly';
export const RECURRING_CADENCES: RecurringCadence[] = ['weekly', 'monthly', 'quarterly', 'yearly'];

export function nextRecurringRun(from: Date, cadence: RecurringCadence): Date {
  const next = new Date(from.getTime());
  if (cadence === 'weekly') {
    next.setUTCDate(next.getUTCDate() + 7);
    return next;
  }
  const months = cadence === 'monthly' ? 1 : cadence === 'quarterly' ? 3 : 12;
  const day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, lastDay));
  return next;
}

/** Advance past every slot already missed, so a server down for a month raises one paper, not four. */
export function advanceRecurringRun(due: Date, cadence: RecurringCadence, now: Date): Date {
  let next = nextRecurringRun(due, cadence);
  while (next.getTime() <= now.getTime()) next = nextRecurringRun(next, cadence);
  return next;
}
