import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, Textarea } from '../../design-system/components';
import { PendingChangeDiff } from './PendingChangeDiff';
import type { PendingChange } from './pendingChangeDto';

export type PendingDecision = 'approve' | 'reject' | 'cancel';

/**
 * The decision prompt: the diff again, in front of the checker, with room for
 * the reason that lands on the record. Withdrawal asks no reason — the maker
 * is taking their own proposal back.
 */
export function PendingChangeDecisionDialog({
  change, decision, busy, onClose, onConfirm,
}: {
  change: PendingChange;
  decision: PendingDecision;
  busy: boolean;
  onClose: () => void;
  onConfirm: (note: string) => void;
}) {
  const { t } = useTranslation();
  // The reason is read once, on confirm; it needs no re-render while typing.
  const note = useRef('');
  const title = t(`pendingChanges.${decision}Title`);
  const confirmLabel = decision === 'approve'
    ? t('pendingChanges.approve')
    : decision === 'reject' ? t('pendingChanges.reject') : t('pendingChanges.cancelMine');
  return (
    <Dialog
      title={title}
      onClose={onClose}
      wide
      actions={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>{t('common.cancel')}</Button>
          <Button
            variant={decision === 'approve' ? 'primary' : 'danger'}
            loading={busy}
            onClick={() => onConfirm(note.current)}
          >
            {confirmLabel}
          </Button>
        </>
      )}
    >
      <p className="pending-decision__hint">{t(`pendingChanges.${decision}Hint`)}</p>
      <PendingChangeDiff diff={change.diff} />
      {decision !== 'cancel' ? (
        <div className="pending-decision__reason">
          <Textarea
            label={t('pendingChanges.reason')}
            hint={t('pendingChanges.reasonHint')}
            optional
            defaultValue=""
            maxLength={500}
            onChange={(event) => { note.current = event.target.value; }}
          />
        </div>
      ) : null}
    </Dialog>
  );
}
