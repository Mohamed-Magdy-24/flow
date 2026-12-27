import type { SignatureValue } from '../../documents/SignaturePad';

export interface ApprovalsUiState {
  selected: Set<string>;
  confirmBulk: boolean;
  promptSignature: boolean;
  signatureDraft: SignatureValue | null;
  checkingSignature: boolean;
}

export const initialApprovalsUi: ApprovalsUiState = {
  selected: new Set(), confirmBulk: false, promptSignature: false, signatureDraft: null, checkingSignature: false,
};
