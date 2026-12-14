import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import type { EtaSubmission } from '../../shared/api/types';
import { EtaAttemptsTable } from './EtaAttemptsTable';

/**
 * What a person reads in the submission record, in their own language.
 *
 * The defect these tests hold shut: the record printed a raw code as the text of a column, so an
 * Arabic reader saw an identifier where a sentence about what the Tax Authority answered belongs.
 * Two rows here carry codes - one as an ETA error code beside a sentence, one as a state nobody has
 * written a sentence for - and neither may reach the page as bare text.
 */
afterEach(cleanup);

const row = (over: Partial<EtaSubmission>): EtaSubmission =>
  ({
    attempt: 1,
    environment: 'preproduction',
    httpStatus: 202,
    outcome: 'accepted',
    submissionUuid: 'SUB-1',
    etaUuid: 'ETA-UUID-1',
    longId: 'ETA-LONG-1',
    errorCode: null,
    errorMessage: null,
    correlationId: null,
    requestedAt: '2026-12-14T09:30:24.000Z',
    ...over,
  }) as EtaSubmission;

const ROWS: EtaSubmission[] = [
  row({ attempt: 1 }),
  row({ attempt: 2, outcome: 'rejected', httpStatus: 202, etaUuid: null, errorCode: 'InvalidTaxRate', errorMessage: 'سعر الضريبة لا يطابق نوعها' }),
  row({ attempt: 3, outcome: 'failed', httpStatus: null, etaUuid: null, errorCode: 'ETASUBMISSION', errorMessage: null }),
  row({ attempt: 4, outcome: 'ETASUBMISSION' as EtaSubmission['outcome'], httpStatus: 500, etaUuid: null, errorCode: null, errorMessage: null }),
];

/**
 * Everything the reader can see, minus identifiers: a code the Tax Authority issued, a document id, a
 * timestamp. Those are set apart in the page (a monospaced element or a left-to-right span), and they
 * are the only Latin a reader may meet on an Arabic screen.
 */
function visibleProse(container: HTMLElement): string {
  let text = container.textContent ?? '';
  for (const el of Array.from(container.querySelectorAll('code, [dir="ltr"]'))) {
    const value = el.textContent ?? '';
    if (value) text = text.split(value).join(' ');
  }
  return text;
}

describe('the submission record in Arabic', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('ar');
  });

  it('carries no Latin word anywhere outside a monospaced identifier', () => {
    const { container } = render(<EtaAttemptsTable rows={ROWS} />);
    expect(visibleProse(container)).not.toMatch(/[A-Za-z]{3,}/);
  });

  it('never prints a raw state as the answer, and says so instead', () => {
    render(<EtaAttemptsTable rows={ROWS} />);
    // The known states read as words.
    expect(screen.getAllByText('مقبول').length).toBeGreaterThan(0);
    expect(screen.getAllByText('مرفوض').length).toBeGreaterThan(0);
    expect(screen.getAllByText('فشل').length).toBeGreaterThan(0);
    // The state nobody wrote a sentence for reads as a sentence, not as the state.
    expect(screen.getAllByText('أُرسل، ولم يُعرف الرد').length).toBe(1);
    // The state nobody wrote a sentence for is not printed anywhere as prose.
    const { container } = render(<EtaAttemptsTable rows={ROWS} />);
    expect(visibleProse(container)).not.toContain('ETASUBMISSION');
  });

  it('keeps the authority\'s own error code beside a sentence, not in place of one', () => {
    const { container } = render(<EtaAttemptsTable rows={ROWS} />);
    const codes = Array.from(container.querySelectorAll('code')).map((el) => el.textContent);
    expect(codes).toContain('ETASUBMISSION');
    const rows = Array.from(container.querySelectorAll('tbody tr'));
    expect(rows).toHaveLength(ROWS.length);
    // A code with no message: a sentence, with the code set apart after it.
    expect(rows[2]?.textContent).toContain('أجابت المصلحة برمز دون رسالة.');
    expect(rows[2]?.textContent).toContain('ETASUBMISSION');
    // Nothing at all from the authority: a sentence, and no code invented.
    expect(rows[3]?.textContent).toContain('لا توجد رسالة من المصلحة.');
  });

  it('does not put a code in the column that holds the authority\'s document id', () => {
    render(<EtaAttemptsTable rows={ROWS} />);
    const ids = screen.getAllByText('—');
    // Three rows have no ETA document id: the two failures and the unknown state.
    expect(ids.length).toBeGreaterThanOrEqual(3);
  });
});

describe('the submission record in English', () => {
  it('reads as sentences there too', async () => {
    await i18n.changeLanguage('en');
    render(<EtaAttemptsTable rows={ROWS} />);
    expect(screen.getAllByText('Accepted').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Sent, the answer was not recognised').length).toBe(1);
    expect(screen.getAllByText('The Tax Authority answered with a code and no message.').length).toBe(1);
  });
});
