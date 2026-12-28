import { describe, expect, it } from 'vitest';
import { DocumentStatus } from '../../shared/api/types';
import { documentStatusView, isDocumentInReview } from './documentStatusView';

describe('documentStatusView', () => {
  it('classifies finished papers and clears their current stage', () => {
    expect(documentStatusView(DocumentStatus.Approved, 3)).toMatchObject({ finished: true, inReview: false, currentStage: null });
    expect(documentStatusView(DocumentStatus.Paid, null).finished).toBe(true);
  });
  it('exposes the current stage only while in review', () => {
    expect(documentStatusView(DocumentStatus.InReview, 2)).toMatchObject({ inReview: true, currentStage: 2, showReturnedBanner: false });
    expect(documentStatusView(DocumentStatus.Draft, 2).currentStage).toBeNull();
  });
  it('flags the returned banner for returned and cancelled papers', () => {
    expect(documentStatusView(DocumentStatus.Returned).showReturnedBanner).toBe(true);
    expect(documentStatusView(DocumentStatus.ReturnedToAdmin)).toMatchObject({ showReturnedBanner: true, returnedToAdmin: true });
    expect(documentStatusView(DocumentStatus.Cancelled)).toMatchObject({ showReturnedBanner: true, cancelled: true });
  });
  it('gates polling on review only', () => {
    expect(isDocumentInReview(DocumentStatus.InReview)).toBe(true);
    expect(isDocumentInReview(DocumentStatus.Approved)).toBe(false);
    expect(isDocumentInReview(undefined)).toBe(false);
  });
});
