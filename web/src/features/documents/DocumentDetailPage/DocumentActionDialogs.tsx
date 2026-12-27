import { useTranslation } from 'react-i18next';
import { Badge, Button, Dialog, Textarea } from '../../../design-system/components';
import type { DocumentDetail } from '../../../shared/api/types';
import { PersonSelect } from '../PersonSelect';
import { DEFAULT_SIGNATURE_MAX_BYTES, SignaturePad, type SignatureValue } from '../SignaturePad';
import { SavedSignature } from './SavedSignature';
import { COMMENT_MAX } from './CommentMax';
import type { Dialogs } from './Dialogs';
type Props = {
  doc: DocumentDetail; dialog: Dialogs; close: () => void; commentOk: boolean; person: string; setPerson: (value: string) => void;
  text: string; setText: (value: string) => void; refText: string; setRefText: (value: string) => void;
  signature: SignatureValue | null; setSignature: (value: SignatureValue | null) => void; connectionId: string; setConnectionId: (value: string) => void;
  lang: string; runPending: boolean; approvePending: boolean; forwardPending: boolean; reassignPending: boolean; removePending: boolean; sendPending: boolean;
  run: (action: string, body?: {[key: string]: unknown}) => void; onApprove: () => void; onForward: () => void; onReassign: () => void;
  onRemove: () => void; onSend: () => void;
};

function PeopleDialogs({ dialog, close, person, setPerson, forwardPending, reassignPending, removePending, onForward, onReassign, onRemove }: Props) {
  const { t } = useTranslation();
  return <>
    {dialog === 'forward' && <Dialog title={t('granular.forwardTitle')} onClose={close} actions={<><Button variant="ghost" onClick={close}>{t('common.cancel')}</Button><Button disabled={!person} loading={forwardPending} onClick={onForward}>{t('granular.forward')}</Button></>}>
      <p>{t('granular.forwardBody')}</p><PersonSelect label={t('granular.person')} value={person} onChange={setPerson} />
    </Dialog>}
    {dialog === 'reassign' && <Dialog title={t('granular.reassignTitle')} onClose={close} actions={<><Button variant="ghost" onClick={close}>{t('common.cancel')}</Button><Button disabled={!person} loading={reassignPending} onClick={onReassign}>{t('granular.reassign')}</Button></>}>
      <p>{t('granular.reassignBody')}</p><PersonSelect label={t('granular.person')} value={person} onChange={setPerson} />
    </Dialog>}
    {dialog === 'delete' && <Dialog title={t('granular.deleteTitle')} onClose={close} actions={<><Button variant="ghost" onClick={close}>{t('common.cancel')}</Button><Button variant="danger" loading={removePending} onClick={onRemove}>{t('granular.deleteDraft')}</Button></>}>
      <p>{t('granular.deleteBody')}</p>
    </Dialog>}
  </>;
}

function SignatureApprovalDialog({ doc, dialog, close, signature, setSignature, approvePending, onApprove }: Props) {
  const { t } = useTranslation();
  if (dialog !== 'approve') return null;
  return <Dialog title={t('actions.approveTitle')} onClose={close} actions={<>
    <Button variant="ghost" onClick={close}>{t('common.cancel')}</Button>
    <Button disabled={doc.signatureRequired && !doc.signatureOnFile && !signature} loading={approvePending} onClick={onApprove}>{t('actions.approve')}</Button>
  </>}>
    <p>{doc.signatureRequired && !doc.signatureOnFile ? t('actions.approveNeedsSignature') : t('actions.approveBody')}</p>
    {doc.signatureOnFile ? <SavedSignature /> : <>
      <SignaturePad value={signature} onChange={setSignature} maxBytes={DEFAULT_SIGNATURE_MAX_BYTES} />
      <p className="detail-signature__hint">{t('actions.signatureSaveFirst')}</p>
    </>}
  </Dialog>;
}

function TextActionDialogs({ dialog, close, text, setText, refText, setRefText, commentOk, runPending, run }: Props) {
  const { t } = useTranslation();
  return <>
    {dialog === 'withdraw' && <Dialog title={t('actions.withdrawTitle')} onClose={close} actions={<><Button variant="ghost" onClick={close}>{t('common.cancel')}</Button><Button variant="danger" loading={runPending} onClick={() => run('withdraw')}>{t('actions.withdraw')}</Button></>}>
      <p>{t('actions.withdrawBody')}</p>
    </Dialog>}
    {dialog === 'return' && <Dialog title={t('actions.returnTitle')} onClose={close} actions={<>
      <Button variant="ghost" onClick={close}>{t('common.cancel')}</Button>
      <Button variant="secondary" disabled={!commentOk} loading={runPending} onClick={() => run('return', { comment: text.trim(), to: 'creator' })}>{t('actions.returnToWriter')}</Button>
      <Button variant="secondary" disabled={!commentOk} loading={runPending} onClick={() => run('return', { comment: text.trim(), to: 'accounts_admin' })}>{t('actions.sendToAdmin')}</Button>
    </>}>
      <p>{t('actions.returnBody')}</p><Textarea label={t('actions.returnComment')} hint={t('actions.returnHint')} value={text} onChange={(e) => setText(e.target.value)} maxLength={COMMENT_MAX} />
    </Dialog>}
    {dialog === 'purchase' && <Dialog title={t('actions.purchaseTitle')} onClose={close} actions={<><Button variant="ghost" onClick={close}>{t('common.cancel')}</Button><Button loading={runPending} onClick={() => run('purchase', text.trim() ? { note: text.trim() } : {})}>{t('actions.purchase')}</Button></>}>
      <p>{t('actions.purchaseBody')}</p><Textarea label={t('actions.purchaseNote')} hint={t('common.optional')} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />
    </Dialog>}
    {dialog === 'pay' && <Dialog title={t('actions.payTitle')} onClose={close} actions={<><Button variant="ghost" onClick={close}>{t('common.cancel')}</Button><Button disabled={refText.trim().length < 2 || refText.trim().length > 120} loading={runPending} onClick={() => run('pay', { reference: refText.trim(), ...(text.trim() ? { note: text.trim() } : {}) })}>{t('actions.pay')}</Button></>}>
      <p>{t('actions.payBody')}</p><Textarea label={t('actions.payReference')} value={refText} onChange={(e) => setRefText(e.target.value)} maxLength={120} />
      <Textarea label={t('actions.payNote')} hint={t('common.optional')} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />
    </Dialog>}
    {dialog === 'cancel' && <Dialog title={t('actions.cancelTitle')} onClose={close} actions={<><Button variant="ghost" onClick={close}>{t('common.cancel')}</Button><Button variant="danger" disabled={!commentOk} loading={runPending} onClick={() => run('cancel', { reason: text.trim() })}>{t('actions.cancel')}</Button></>}>
      <p>{t('actions.cancelBody')}</p><Textarea label={t('actions.cancelReason')} hint={t('actions.returnHint')} value={text} onChange={(e) => setText(e.target.value)} maxLength={COMMENT_MAX} />
    </Dialog>}
    {dialog === 'relay' && <Dialog title={t('actions.relayTitle')} onClose={close} actions={<><Button variant="ghost" onClick={close}>{t('common.cancel')}</Button><Button loading={runPending} onClick={() => run('relay', text.trim() ? { note: text.trim() } : {})}>{t('actions.relay')}</Button></>}>
      <Textarea label={t('actions.relayNote')} hint={t('common.optional')} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />
    </Dialog>}
  </>;
}

function ConnectionDialog({ doc, dialog, close, lang, connectionId, setConnectionId, sendPending, onSend }: Props) {
  const { t } = useTranslation();
  if (dialog !== 'send') return null;
  return <Dialog title={t('integrations.sendTitle')} onClose={close} actions={<>
    <Button variant="ghost" onClick={close}>{t('common.cancel')}</Button>
    <Button loading={sendPending} disabled={!connectionId} onClick={onSend}>{t('integrations.send')}</Button>
  </>}>
    <p>{t('integrations.sendBody')}</p><ul className="detail-connections">{doc.connections.map((connection) => <li key={connection.id}>
      <label className="detail-connections__row"><input type="radio" name="connection" value={connection.id} checked={connectionId === connection.id} onChange={() => setConnectionId(connection.id)} />
        <span>{lang === 'ar' ? connection.nameAr : connection.nameEn}</span>
        <span className="detail-connections__owner">{connection.mine ? t('integrations.mineShort') : t('integrations.sendOwnedBy', { name: connection.ownerName ?? connection.sharedByName ?? '' })}</span>
        <Badge tone={connection.health === 'healthy' ? 'success' : connection.health === 'unhealthy' ? 'danger' : 'neutral'}>{t(`integrations.health.${connection.health}`)}</Badge>
      </label>
    </li>)}</ul>
  </Dialog>;
}

export function DocumentActionDialogs(props: Props) {
  return <>
    <PeopleDialogs {...props} />
    <SignatureApprovalDialog {...props} />
    <TextActionDialogs {...props} />
    <ConnectionDialog {...props} />
  </>;
}
