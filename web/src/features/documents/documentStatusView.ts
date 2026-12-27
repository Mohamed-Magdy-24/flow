import type { DocumentStatus } from '../../shared/api/types';

/**
 * The one place raw document-status literals are interpreted. Render code reads
 * these named flags off the view model instead of comparing status strings, so
 * a new status is classified here once and every screen follows.
 */
export interface DocumentStatusView {
  finished: boolean;
  inReview: boolean;
  returnedToAdmin: boolean;
  cancelled: boolean;
  /** A returned/cancelled paper shows the banner carrying the reason. */
  showReturnedBanner: boolean;
  /** Stage the paper currently sits at, or null when it is not in review. */
  currentStage: number | null;
}

export function documentStatusView(status: DocumentStatus, currentStep: number | null = null): DocumentStatusView {
  const finished = status === 'APPROVED' || status === 'PAID';
  const inReview = status === 'IN_REVIEW';
  return {
    finished,
    inReview,
    returnedToAdmin: status === 'RETURNED_TO_ADMIN',
    cancelled: status === 'CANCELLED',
    showReturnedBanner: status === 'RETURNED' || status === 'RETURNED_TO_ADMIN' || status === 'CANCELLED',
    currentStage: inReview ? currentStep : null,
  };
}

/** Polling gate: only a paper in review can change under the reader. */
export function isDocumentInReview(status: DocumentStatus | undefined): boolean {
  return status === 'IN_REVIEW';
}
