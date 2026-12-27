import { describe, expect, it } from 'vitest';
import { paperProgressOf } from './PaperProgressBlocker';
import type { DocumentDetail } from '../../shared/api/types';
const doc = (patch: Partial<DocumentDetail>): DocumentDetail => ({
  status: 'IN_REVIEW', currentStep: 2,
  workflowSteps: [{ stepNo: 1 }, { stepNo: 2 }, { stepNo: 3 }, { stepNo: 4 }, { stepNo: 5 }],
  deadline: { kind: 'step', stepNo: 2, dueAt: '', hoursLeft: 50, overdue: false },
  ...patch,
} as DocumentDetail);

describe('paperProgressOf (#19)', () => {
  it('prefers the server progress/blocker figures', () => {
    expect(paperProgressOf(doc({ progress: { stage: 3, total: 5, percent: 40, daysLeft: 2, overdue: false } })))
      .toEqual({ stage: 3, total: 5, percent: 40, daysLeft: 2, overdue: false });
  });
  it('falls back to stage x/y and days left from the deadline', () => {
    expect(paperProgressOf(doc({}))).toEqual({ stage: 2, total: 5, percent: 20, daysLeft: 3, overdue: false });
  });
  it('overdue deadline counts negative days', () => {
    const overdue = doc({ deadline: { kind: 'step', stepNo: 2, dueAt: '', hoursLeft: -30, overdue: true } });
    expect(paperProgressOf(overdue)).toMatchObject({ daysLeft: -2, overdue: true });
  });
});
