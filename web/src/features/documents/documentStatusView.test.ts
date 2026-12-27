import { describe, expect, it } from 'vitest';
import { documentStatusView, isDocumentInReview } from './documentStatusView';

describe('documentStatusView', () => {
  it('classifies finished papers and clears their current stage', () => {
    expect(documentStatusView('APPROVED', 3)).toMatchObject({ finished: true, inReview: false, currentStage: null });
    expect(documentStatusView('PAID', null).finished).toBe(true);
  });
  it('exposes the current stage only while in review', () => {
    expect(documentStatusView('IN_REVIEW', 2)).toMatchObject({ inReview: true, currentStage: 2, showReturnedBanner: false });
    expect(documentStatusView('DRAFT', 2).currentStage).toBeNull();
  });
  it('flags the returned banner for returned and cancelled papers', () => {
    expect(documentStatusView('RETURNED').showReturnedBanner).toBe(true);
    expect(documentStatusView('RETURNED_TO_ADMIN')).toMatchObject({ showReturnedBanner: true, returnedToAdmin: true });
    expect(documentStatusView('CANCELLED')).toMatchObject({ showReturnedBanner: true, cancelled: true });
  });
  it('gates polling on review only', () => {
    expect(isDocumentInReview('IN_REVIEW')).toBe(true);
    expect(isDocumentInReview('APPROVED')).toBe(false);
    expect(isDocumentInReview(undefined)).toBe(false);
  });
});
