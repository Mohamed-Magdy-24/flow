import { render } from '@testing-library/react';
import { DocumentStatus } from '../../shared/api/types';
import { afterEach, describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import { detailsOf } from './auditDetails';

/**
 * The audit line the CFO and the GM read. Every field carries a label in their language, a date is its
 * own run, and a structure is a count they can open rather than a serialisation with a UUID in it.
 * The empty and the nested cases are here first, because those are the two that went wrong.
 */
const entry = (over: {[key: string]: unknown} = {}) => ({ id: 'a1', at: '2026-12-14T12:33:00.000Z', action: 'x', entity: 'document', entityId: null, before: null, after: null, ...over });

const render1 = (row: {[key: string]: unknown}, lang: 'en' | 'ar' = 'en') => {
  const { container } = render(<>{detailsOf(entry(row) as never, i18n.getFixedT(lang) as never, lang)}</>);
  return container.textContent ?? '';
};

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('the audit details line', () => {
  it('renders nothing at all when every value is null or hidden', async () => {
    expect(render1({ after: { id: 'x', siteId: 'y', actorBy: 'z' } })).toBe('');
    expect(render1({ after: null, before: null })).toBe('');
    // A fingerprint or a secret is not a change a reader can use, and it is not a field they can name.
    expect(render1({ after: { canonicalHash: 'ab12', submissionUuid: 'u-1', clientSecret: 'sh', certificateThumbprint: 'tp' } })).toBe('');
  });

  it('shows a structure as a count, never as its serialisation', async () => {
    const text = render1({ after: { grants: [{ siteId: '009d95d3-1111-2222-3333-444455556666', permission: 'papers.print' }] } });
    expect(text).toContain('Grants');
    expect(text).not.toContain('009d95d3');
    expect(text).not.toContain('papers.print');
    expect(text).not.toContain('{');
    expect(text).toContain('1 entry');
  });

  it('names the type instead of printing its code', async () => {
    const text = render1({ after: { type: 'CDV' } });
    expect(text).toContain('Cash Disbursement Voucher');
    expect(text).not.toContain('CDV');
  });

  it('prints a date as its own run', async () => {
    const { container } = render(<>{detailsOf(entry({ after: { dueAt: '2026-12-15T12:33:00.000Z' } }) as never, i18n.getFixedT('en') as never, 'en')}</>);
    expect(container.textContent).toContain('Due');
    expect(container.textContent).toContain('15 Dec 2026');
    expect(container.querySelector('[data-date-run]')).toBeTruthy();
  });

  it('labels every field in the reader language rather than printing the key', async () => {
    const text = render1({ after: { step: 1, dueAt: '2026-12-15T12:33:00.000Z', status: DocumentStatus.InReview } }, 'ar');
    expect(text).toContain('المرحلة');
    expect(text).toContain('الاستحقاق');
    expect(text).toContain('قيد المراجعة');
    // No Latin key survived: the line is a sentence in the reader's language.
    expect(text).not.toMatch(/dueAt|step|status/);
  });

  it('turns a field nobody has labelled into words, not into its identifier', async () => {
    // The next hundred fields arrive through spreads and helpers, where no label is waiting for them.
    expect(render1({ after: { handoverWindow: '3 days' } })).toContain('Handover window');
    expect(render1({ after: { handoverWindow: '3 days' } })).not.toContain('handoverWindow');
    const snake = render1({ after: { returned_to_admin: 'true' } });
    expect(snake).toContain('Returned to admin');
    expect(snake).not.toContain('returned_to_admin');
    const camel = render1({ after: { stoppedCallsLastWeek: 3 } });
    expect(camel).toContain('Stopped calls last week');
    expect(camel).not.toContain('stoppedCallsLastWeek');
  });

  it('says on what authority a stage was handed on, in both languages', async () => {
    // Reassignment writes why it was allowed, so an auditor can tell a colleague handing their own
    // stage on from an administrator moving a stage nobody could reach. The ground reads as words,
    // never as the code it was stored as.
    const row = { action: 'reassign', after: { step: 2, assigneeId: '11111111-2222-3333-4444-555555555555', via: 'reassignment_right' } };
    const en = render1(row, 'en');
    expect(en).toContain('Via: Reassignment right');
    expect(en).not.toContain('reassignment_right');
    expect(en).not.toContain('1111');
    const ar = render1(row, 'ar');
    expect(ar).toContain('حق إعادة الإسناد');
    expect(ar).not.toContain('reassignment_right');
    const peer = render1({ action: 'reassign', after: { step: 2, via: 'stage_holder' } }, 'en');
    expect(peer).toContain('Via: Stage holder');
    expect(peer).not.toContain('stage_holder');
  });

  it('keeps the ninety-character line by dropping whole pairs, never cutting a date', async () => {
    const text = render1({ after: { note: 'x'.repeat(200), status: DocumentStatus.Approved } });
    expect(text.length).toBeLessThanOrEqual(91);
    expect(text.endsWith('…')).toBe(true);
    expect(text).not.toContain(DocumentStatus.Approved);
  });
});
