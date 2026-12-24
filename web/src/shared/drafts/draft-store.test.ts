import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearDraft, DRAFT_TTL_MS, isSensitiveDraftKey, loadDraft, sanitizeDraft, saveDraft } from './draft-store';

const ALLOWED = ['typeCode', 'siteId', 'currency', 'amount', 'password', 'summary'] as const;

describe('draft store: non-sensitive fields only', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('drops fields that are not allowlisted', () => {
    expect(sanitizeDraft({ typeCode: 'PO', summary: 'secret plan', extra: 'x' }, ['typeCode'])).toEqual({ typeCode: 'PO' });
  });

  it('drops sensitive fields even when the caller allowlists them', () => {
    const clean = sanitizeDraft(
      { typeCode: 'PO', amount: '5000', password: 'hunter2', salary: '9', iban: 'EG1', authToken: 't' },
      [...ALLOWED, 'salary', 'iban', 'authToken'],
    );
    expect(clean).toEqual({ typeCode: 'PO' });
    expect(isSensitiveDraftKey('field:amount')).toBe(true);
    expect(isSensitiveDraftKey('typeCode')).toBe(false);
  });

  it('round-trips through storage, scoped to the account', () => {
    saveDraft('u1', 'document-new', { typeCode: 'PO', siteId: 's1', amount: '5' }, ALLOWED);
    expect(loadDraft('u1', 'document-new', ALLOWED)).toEqual({ typeCode: 'PO', siteId: 's1' });
    expect(loadDraft('u2', 'document-new', ALLOWED)).toBeNull();
    expect(localStorage.getItem('flow.draft.u1.document-new')).not.toContain('5000');
    expect(JSON.stringify(localStorage)).not.toContain('"amount"');
  });

  it('expires after the TTL and removes the stale draft', () => {
    saveDraft('u1', 'f', { typeCode: 'PO' }, ALLOWED);
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + DRAFT_TTL_MS + 1);
    expect(loadDraft('u1', 'f', ALLOWED)).toBeNull();
    expect(localStorage.getItem('flow.draft.u1.f')).toBeNull();
  });

  it('re-sanitizes a tampered or older draft on load', () => {
    localStorage.setItem(
      'flow.draft.u1.f',
      JSON.stringify({ v: 1, savedAt: Date.now(), values: { typeCode: 'PO', password: 'x', notAllowed: 'y' } }),
    );
    expect(loadDraft('u1', 'f', ALLOWED)).toEqual({ typeCode: 'PO' });
  });

  it('clear removes the draft; saving only-empty values removes it too', () => {
    saveDraft('u1', 'f', { typeCode: 'PO' }, ALLOWED);
    clearDraft('u1', 'f');
    expect(loadDraft('u1', 'f', ALLOWED)).toBeNull();
    saveDraft('u1', 'f', { typeCode: 'PO' }, ALLOWED);
    saveDraft('u1', 'f', { typeCode: '' }, ALLOWED);
    expect(loadDraft('u1', 'f', ALLOWED)).toBeNull();
  });
});
