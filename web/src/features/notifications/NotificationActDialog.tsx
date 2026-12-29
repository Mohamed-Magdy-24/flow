import { useTranslation } from 'react-i18next';
import { Button, Dialog, Textarea } from '../../design-system/components';

/** Confirm approving or returning the paper behind a notification. */
export function NotificationActDialog(props: {
  action: 'approve' | 'return';
  comment: string;
  pending: boolean;
  canConfirm: boolean;
  onCommentChange: (comment: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  const approving = props.action === 'approve';
  return (
    <Dialog
      title={t(approving ? 'actions.approveTitle' : 'actions.returnTitle')}
      onClose={props.onClose}
      actions={<>
        <Button variant="ghost" onClick={props.onClose}>{t('common.cancel')}</Button>
        <Button loading={props.pending} disabled={!props.canConfirm} onClick={props.onConfirm}>
          {t(approving ? 'actions.approve' : 'actions.return')}
        </Button>
      </>}
    >
      {approving ? (
        <p>{t('actions.approveBody')}</p>
      ) : (
        <Textarea label={t('actions.returnComment')} required value={props.comment} onChange={(e) => props.onCommentChange(e.target.value)} maxLength={1000} />
      )}
    </Dialog>
  );
}
