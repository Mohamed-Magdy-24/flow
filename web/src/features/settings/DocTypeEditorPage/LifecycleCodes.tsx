import '.././DocTypeEditorPage.css';

import { DocumentStatus } from '../../../shared/api/types';

export const LIFECYCLE_CODES: DocumentStatus[] = [DocumentStatus.Returned, DocumentStatus.ReturnedToAdmin, DocumentStatus.AtPurchasing, DocumentStatus.Approved, DocumentStatus.Paid, DocumentStatus.Cancelled];
