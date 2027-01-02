import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { arJson, enJson } from '../../i18n/resources';
import { DocumentStatus } from '../../shared/api/types';
import { StatusBadge } from './StatusBadge';
import { DocumentListControls } from './DocumentListPage/DocumentListControls';
import { STATUSES } from './DocumentListPage/DocumentStatuses';

/**
 * His 25.2: a status is explainable where it is. Every chip carries one sentence — what the status
 * means and what happens next — on hover and on keyboard focus, and the list's filter shows the same
 * sentence for the status chosen, so it is readable on a phone. This test is the guard: a new status
 * cannot ship without its sentence in both languages, and the two places the sentence appears are
 * proved to carry it.
 */
// The controls render a person picker that reads the signed-in account; this test is about the
// status filter's sentence, so the picker is not needed.
vi.mock('./PersonSelect', () => ({ PersonSelect: () => null }));

const meaning = (dict: unknown, status: string): unknown =>
  (dict as { status: { meaning?: {[k: string]: unknown} } }).status.meaning?.[status];

describe('every status carries a sentence', () => {
  it.each(STATUSES.map((status) => [status]))('%s has one in English and Arabic', (status) => {
    for (const [language, dict] of [['en', enJson], ['ar', arJson]] as const) {
      const sentence = meaning(dict, status);
      expect(typeof sentence, `${language} has no sentence for ${status}`).toBe('string');
      expect(String(sentence).length, `${language} sentence for ${status} is too short`).toBeGreaterThan(20);
    }
  });

  it('puts the sentence on the chip, for hover and for keyboard focus', () => {
    render(<StatusBadge status={DocumentStatus.InReview} />);
    const chip = screen.getByText('In review');
    const sentence = String(meaning(enJson, 'IN_REVIEW'));
    expect(chip.getAttribute('title')).toBe(sentence);
    expect(chip.getAttribute('data-hint')).toBe(sentence);
    // Focusable, so a person on a keyboard can reach the sentence without a mouse.
    expect(chip.getAttribute('tabindex')).toBe('0');
  });

  it('shows the sentence under the filter for the status chosen, where hover does not exist', () => {
    const noop = vi.fn();
    const props = {
      scope: 'visible' as const, params: new URLSearchParams('status=APPROVED'), types: [], typeName: () => '',
      savedFilters: [], profile: null, hasFilters: true, saveOpen: false, filterName: '', renameOpen: false,
      renameName: '', shareOpen: false, shareKind: 'user' as const, shareTarget: '', savePending: false,
      updatePending: false, deletePending: false, sharePending: false, unsharePending: false,
      update: noop, debouncedUpdate: noop, onChooseSaved: noop, onSaveOpen: noop, onRenameOpen: noop, onShareOpen: noop,
      onSaveClose: noop, onRenameClose: noop, onShareClose: noop, onFilterNameChange: noop, onRenameNameChange: noop,
      onSave: noop, onUpdateFilters: noop, onRename: noop, onDelete: noop, onShare: noop, onUnshare: noop,
      onShareKindChange: noop, onShareTargetChange: noop, onClear: noop,
    };
    render(<MemoryRouter><DocumentListControls {...props} /></MemoryRouter>);
    expect(screen.getByText(String(meaning(enJson, 'APPROVED')))).toBeTruthy();
  });
});
