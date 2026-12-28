import '.././DocTypeEditorPage.css';
import { State } from './State';
import { EMPTY_STEP } from './EmptyStep';
import { defaultStatuses } from './DefaultStatuses';
import { CORE_APPROVAL_KEYS } from './CoreApprovalKeys';
import { DocumentStatus } from '../../../shared/api/types';

export const EMPTY: State = {
  code: '', nameEn: '', nameAr: '', enabled: true, amountRequired: false, minAttachments: 0, requiresSignature: false, allowSelfPayment: false, approvalFields: [...CORE_APPROVAL_KEYS], terminalState: DocumentStatus.Approved,
  creatorRoles: ['standard_user'], attachmentSlots: [], signaturePlacements: [], steps: [EMPTY_STEP], fields: [], statuses: defaultStatuses(1),
};
