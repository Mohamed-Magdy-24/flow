import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { ArchiveFilters } from './ArchiveLocalView';

/**
 * His words: "Year, month, and day as separate filters are redundant - from-date to to-date is enough
 * (Magdy confirmed), and the date appears clearly with its parts." Three boxes that had to agree became
 * one range, which is also three fewer fields in a row he asked to keep to two lines.
 */
const profile = { id: 'u1', typeCodes: ['CDV', 'PCV'] } as never;
const show = () => render(
  <ArchiveFilters params={new URLSearchParams()} profile={profile} can={() => true} siteFilter=""
    update={vi.fn()} debouncedUpdate={vi.fn()}
    query={{} as never} filtered={false} setOpenId={vi.fn()} setParams={vi.fn()} />,
);

describe('the archive asks for a date range, not three parts', () => {
  it('offers no year, month or day box', () => {
    show();
    expect(screen.queryByLabelText(/^Year$/)).toBeNull();
    expect(screen.queryByLabelText(/^Month$/)).toBeNull();
    expect(screen.queryByLabelText(/^Day$/)).toBeNull();
  });

  it('offers the types this account may use as a choice, never free text', () => {
    show();
    const typeSelect = screen.getAllByRole('combobox')[0] as HTMLSelectElement;
    expect([...typeSelect.options].map((o) => o.value)).toEqual(['', 'CDV', 'PCV']);
    expect(screen.queryByPlaceholderText(/type/i)).toBeNull();
  });

  it('keeps the range and the filters that name what a person is looking for', () => {
    show();
    expect(screen.getByText('From date')).toBeTruthy();
    expect(screen.getByText('To date')).toBeTruthy();
    expect(screen.getAllByText('Type').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('combobox').length).toBeGreaterThanOrEqual(3);
  });
});
