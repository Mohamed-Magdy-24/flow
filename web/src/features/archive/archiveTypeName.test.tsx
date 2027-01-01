import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import '../../i18n';
import { ArchiveLocalView } from './ArchiveLocalView';

/**
 * His words: "There is a small letter/mark next to the document that is not understood - remove it or
 * clarify it." The type column printed the bare code, which reads as a mark to anyone who does not know
 * the catalogue. It prints the paper's name now, and only falls back to the code when there is no name.
 */
const items = [
  { id: 'a1', typeCode: 'CDV', title: 'March 2019 cash disbursement', referenceNo: 'OLD-1', siteCode: 'BNF', docDate: '2019-03-14', fileCount: 2 },
  { id: 'a2', typeCode: 'ZZZ', title: 'A type nobody named', referenceNo: null, siteCode: 'BNF', docDate: '2019-02-10', fileCount: 0 },
];

const show = () => {
  const query = { data: { items, page: 1, pageSize: 20, total: 2 }, isLoading: false, isError: false, refetch: () => undefined } as never;
  return render(
    <MemoryRouter>
      <ArchiveLocalView params={new URLSearchParams()} profile={{ id: 'u1', typeCodes: ['CDV'] } as never} can={() => true}
        siteFilter="" update={() => undefined} debouncedUpdate={() => undefined} query={query}
        filtered={false} setOpenId={() => undefined} setParams={() => undefined} />
    </MemoryRouter>,
  );
};

describe('the archive names the paper type instead of printing a code', () => {
  it('prints the name a person knows', () => {
    show();
    // Once in the filter list, once in the row: the row is the one that matters, and both say the name.
    expect(screen.getAllByText('Cash Disbursement Voucher').length).toBeGreaterThanOrEqual(2);
  });

  it('falls back to the code only when the catalogue has no name for it', () => {
    show();
    expect(screen.getByText('ZZZ')).toBeTruthy();
  });
});
