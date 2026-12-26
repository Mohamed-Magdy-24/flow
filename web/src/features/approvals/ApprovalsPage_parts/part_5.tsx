import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Dialog } from '../../../design-system/components';
import type { DocumentListItem } from '../../../shared/api/types';
import { DEFAULT_SIGNATURE_MAX_BYTES, SignaturePad, type SignatureValue } from '../../documents/SignaturePad';

type Props = {
  promptSignature: boolean;
  confirmBulk: boolean;
  selectedCount: number;
  signatureDraft: SignatureValue | null;
  selectedDocs: DocumentListItem[];
  savingSignature: boolean;
  approvingBulk: boolean;
  onCloseSignature: () => void;
  onCloseBulk: () => void;
  onSignatureChange: (value: SignatureValue | null) => void;
  onSaveSignature: () => void;
  onApproveBulk: () => void;
};

export function ApprovalDialogs(props: Props) {
  const { t } = useTranslation();
  return <>
    {props.promptSignature && <Dialog title={t('approvals.bulkNeedsSignatureTitle')} onClose={props.onCloseSignature} actions={<>
      <Button variant="ghost" onClick={props.onCloseSignature}>{t('common.cancel')}</Button>
      <Button disabled={!props.signatureDraft} loading={props.savingSignature} onClick={props.onSaveSignature}>{t('account.signatureSave')}</Button>
    </>}>
      <p>{t('approvals.bulkNeedsSignature')}</p>
      <SignaturePad value={props.signatureDraft} onChange={props.onSignatureChange} maxBytes={DEFAULT_SIGNATURE_MAX_BYTES} />
      <p className="bulkbar__sign">{t('approvals.bulkSignatureManage')}{' '}<Link to="/settings/signatures">{t('nav.signatures')}</Link></p>
    </Dialog>}
    {props.confirmBulk && <Dialog title={t('approvals.bulkTitle', { count: props.selectedCount })} onClose={props.onCloseBulk} actions={<>
      <Button variant="ghost" onClick={props.onCloseBulk}>{t('common.cancel')}</Button>
      <Button loading={props.approvingBulk} onClick={props.onApproveBulk}>{t('approvals.approveSelected')}</Button>
    </>}>
      <p>{t('approvals.bulkBody', { count: props.selectedCount })}</p>
      <p className="bulkbar__sign">{t('approvals.bulkSignature', { count: props.selectedCount })}</p>
      <ul className="bulkbar__list">{props.selectedDocs.map((doc) => <li key={doc.id}>
        <span className="bulkbar__num">{doc.number ?? t('approvals.noNumberYet')}</span>
        <span className="bulkbar__summary">{doc.summary}</span>
      </li>)}</ul>
    </Dialog>}
  </>;
}
