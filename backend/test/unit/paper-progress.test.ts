import { describe, expect, it } from 'vitest';
import { daysLeft, noticeSummary, paperProgress, stageNoticePayload } from '../../src/domain/paper-progress.js';

const now = new Date('2026-12-27T12:00:00Z');
const inHours = (h: number) => new Date(now.getTime() + h * 3_600_000);

describe('paperProgress (#19)', () => {
  it('reports stage x/y, cleared percent and days left while in review', () => {
    expect(paperProgress({ status: 'IN_REVIEW', currentStep: 2, totalSteps: 5, deadlineDueAt: inHours(50), now }))
      .toEqual({ stage: 2, total: 5, percent: 20, daysLeft: 3, overdue: false });
  });
  it('a finished paper is at the last stage, 100%', () => {
    expect(paperProgress({ status: 'APPROVED', currentStep: null, totalSteps: 4, deadlineDueAt: null, now }))
      .toEqual({ stage: 4, total: 4, percent: 100, daysLeft: null, overdue: false });
  });
  it('overdue counts negative days; no deadline means no days figure', () => {
    expect(daysLeft(inHours(-1), now)).toBe(-1);
    expect(daysLeft(inHours(1), now)).toBe(1);
    expect(paperProgress({ status: 'DRAFT', currentStep: null, totalSteps: 3, deadlineDueAt: null, now }).daysLeft).toBeNull();
  });
});

describe('stageNoticePayload (#23)', () => {
  it('carries number, trimmed summary and stage x/y for the stage owner', () => {
    const payload = stageNoticePayload({ typeCode: 'CDV', step: 2, totalSteps: 5, number: 'CDV-9', summary: `  ${'x'.repeat(200)} ` });
    expect(payload).toMatchObject({ typeCode: 'CDV', step: 2, totalSteps: 5, number: 'CDV-9' });
    expect(payload.summary.length).toBeLessThanOrEqual(140);
    expect(payload.summary.endsWith('…')).toBe(true);
  });
  it('collapses whitespace and tolerates a missing summary', () => {
    expect(noticeSummary(' a\n b ')).toBe('a b');
    expect(noticeSummary(null)).toBe('');
  });
});
