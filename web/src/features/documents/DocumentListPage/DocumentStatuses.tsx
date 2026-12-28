

import { DocumentStatus } from '../../../shared/api/types';

export const STATUSES = [DocumentStatus.Draft, DocumentStatus.InReview, DocumentStatus.AtPurchasing, DocumentStatus.ReturnedToAdmin, DocumentStatus.Returned, DocumentStatus.Approved, DocumentStatus.Paid, DocumentStatus.Cancelled] as const;
