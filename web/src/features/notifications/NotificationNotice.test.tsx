import { render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import type { NotificationItem } from '../../shared/api/types';
import { NotificationNotice } from './NotificationNotice';

/**
 * What a notice says, branch by branch. The privilege-change events are the
 * regression here: the server emits and mutes them, but neither client had
 * a sentence or a mute row for them, so the card read "a notice about a
 * paper" with no paper and the event could not be switched off.
 */
type NoticeOver = Partial<NotificationItem>;
const item = (over: NoticeOver): NotificationItem => ({
  id: 'n1', documentId: null, event: 'approved', payload: {},
  readAt: null, createdAt: '2026-12-01T00:00:00Z', ...over,
} as NotificationItem);

const textOf = async (over: NoticeOver, lang: 'en' | 'ar' = 'en') => {
  await i18n.changeLanguage(lang);
  const { container } = render(<NotificationNotice item={item(over)} />);
  return container.textContent ?? '';
};

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('NotificationNotice', () => {
  it('the smart stage notice names the paper, its summary and stage x/y', async () => {
    const text = await textOf({
      event: 'awaiting_action',
      payload: { typeCode: 'CDV', number: 'CDV-9', summary: 'Office rent', step: 2, totalSteps: 5 },
    });
    expect(text).toContain('CDV-9');
    expect(text).toContain('Office rent');
    expect(text).toContain('stage 2 of 5');
  });

  it('a problem on the paper names the cause in the words the server used', async () => {
    const text = await textOf({
      event: 'paper_problem',
      payload: { typeCode: 'CDV', number: 'CDV-2027-000001', code: 'required', comment: 'This stage needs the approver\u2019s signature' },
    });
    expect(text).toContain('met a problem');
    expect(text).toContain('This stage needs the approver');
    const arabic = await textOf({ event: 'paper_problem', payload: { typeCode: 'CDV', number: 'CDV-2027-000001', comment: 'التوقيع مطلوب' } }, 'ar');
    expect(arabic).toContain('واجهت مشكلة');
  });

  it('an older awaiting notice without a summary keeps the plain sentence', async () => {
    const text = await textOf({ event: 'awaiting_action', payload: { typeCode: 'CDV' } });
    expect(text).toContain('waiting for your action');
    expect(text).not.toContain('stage');
  });

  it('every privilege-change event reads as its own sentence, in both languages', async () => {
    for (const event of [
      'privilege_change_submitted', 'privilege_change_approved', 'privilege_change_rejected',
      'privilege_change_cancelled', 'privilege_change_conflict',
    ]) {
      const en = await textOf({ event, payload: { requestId: 'r1', kind: 'role', operation: 'grant' } });
      expect(en, event).toContain('privilege change');
      expect(en, event).not.toContain('notice about');
      const ar = await textOf({ event, payload: { requestId: 'r1' } }, 'ar');
      expect(ar, event).toContain('صلاحية');
    }
  });

  it('an automation notice shows its own words in the reader language, with fallback', async () => {
    const payload = { subjectEn: 'Stock low', subjectAr: 'المخزون منخفض', bodyEn: 'Reorder now', bodyAr: '' };
    expect(await textOf({ event: 'automation_notify', payload })).toBe('Stock low — Reorder now');
    // Arabic subject, English body where the automation wrote no Arabic body.
    expect(await textOf({ event: 'automation_notify', payload }, 'ar')).toBe('المخزون منخفض — Reorder now');
  });

  it('an automation notice with no words of its own still says something readable', async () => {
    const text = await textOf({ event: 'automation_notify', payload: {} });
    expect(text.length).toBeGreaterThan(0);
    expect(text).not.toContain('automation_notify');
  });

  it('a failed automation names the workflow, the paper and the reason', async () => {
    const text = await textOf({
      event: 'automation_run_failed',
      payload: { workflowNameEn: 'Nightly', paperNumber: 'PR-3', reasonCode: 'no_approval' },
    });
    expect(text).toContain('Nightly');
    expect(text).toContain('PR-3');
    expect(text).toContain('needs at least one approval stage');
  });

  it('a failed automation without a paper or a known reason keeps the head sentence', async () => {
    const text = await textOf({
      event: 'automation_run_failed',
      payload: { workflowNameEn: 'Nightly', reasonCode: 'no_such_reason' },
    });
    expect(text).toContain('Nightly');
    expect(text).not.toContain('no_such_reason');
    expect(text).not.toContain(':');
  });

  it('an event with no sentence names its paper type, or just the paper', async () => {
    expect(await textOf({ event: 'some_future_event', payload: { typeCode: 'CDV', number: 'CDV-1' } }))
      .toContain('CDV-1');
    const bare = await textOf({ event: 'some_future_event', payload: { number: 'X-1' } });
    expect(bare).toContain('X-1');
    expect(bare).not.toContain('some_future_event');
  });
});
