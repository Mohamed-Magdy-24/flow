import { DocumentStatus } from '../../shared/api/types';

/**
 * The one place raw document-status literals are interpreted. Render code reads
 * these named flags off the view model instead of comparing status strings, so
 * a new status is classified here once and every screen follows.
 */
export interface DocumentStatusView {
  finished: boolean;
  inReview: boolean;
  returnedToAdmin: boolean;
  /** Sent back to its maker or to Accounts Admin (not cancelled). */
  returned: boolean;
  cancelled: boolean;
  /** A returned/cancelled paper shows the banner carrying the reason. */
  showReturnedBanner: boolean;
  /** Stage the paper currently sits at, or null when it is not in review. */
  currentStage: number | null;
}

export function documentStatusView(status: DocumentStatus, currentStep: number | null = null): DocumentStatusView {
  const finished = status === DocumentStatus.Approved || status === DocumentStatus.Paid;
  const inReview = status === DocumentStatus.InReview;
  return {
    finished,
    inReview,
    returnedToAdmin: status === DocumentStatus.ReturnedToAdmin,
    returned: status === DocumentStatus.Returned || status === DocumentStatus.ReturnedToAdmin,
    cancelled: status === DocumentStatus.Cancelled,
    showReturnedBanner: status === DocumentStatus.Returned || status === DocumentStatus.ReturnedToAdmin || status === DocumentStatus.Cancelled,
    currentStage: inReview ? currentStep : null,
  };
}

/** Polling gate: only a paper in review can change under the reader. */
export function isDocumentInReview(status: DocumentStatus | undefined): boolean {
  return status === DocumentStatus.InReview;
}
