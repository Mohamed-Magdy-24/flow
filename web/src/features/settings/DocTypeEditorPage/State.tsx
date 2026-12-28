import { DocumentStatus, type AdminStep, type AttachmentSlot, type SignaturePlacement } from '../../../shared/api/types';
import '.././DocTypeEditorPage.css';
import { StatusLabel } from './StatusLabel';
import { EditorField } from './EditorField';

export interface State {
  code: string;
  nameEn: string;
  nameAr: string;
  enabled: boolean;
  amountRequired: boolean;
  minAttachments: number;
  requiresSignature: boolean;
  allowSelfPayment: boolean;
  approvalFields: string[];
  terminalState: typeof DocumentStatus.Approved | typeof DocumentStatus.AtPurchasing;
  creatorRoles: string[];
  attachmentSlots: AttachmentSlot[];
  signaturePlacements: SignaturePlacement[];
  steps: AdminStep[];
  fields: EditorField[];
  statuses: StatusLabel[];
}
