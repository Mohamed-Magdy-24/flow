import { useTranslation } from 'react-i18next';
import { Badge, Button, Card } from '../../design-system/components';
import { DateText } from '../../shared/DateText';
import { PendingChangeDiff } from './PendingChangeDiff';
import type { PendingDecision } from './PendingChangeDecisionDialog';
import {
  PrivilegeChangeStatuses, privilegeChangeStatusTone, type PendingChange,
} from './pendingChangeDto';

/** One proposal in the queue: who made it, why it waits, the diff, and the decision. */
export function PendingChangeCard({
  change, mine, busy, onDecide,
}: {
  change: PendingChange;
  mine: boolean;
  busy: boolean;
  onDecide: (change: PendingChange, decision: PendingDecision) => void;
}) {
  const { t } = useTranslation();
  const waiting = change.status === PrivilegeChangeStatuses.Pending;
  return (
    <Card>
      <div className="pending-card">
        <div className="pending-card__head">
          <strong>{t(`pendingChanges.kind.${change.kind}`)}</strong>
          <Badge tone={privilegeChangeStatusTone(change.status)}>
            {t(`pendingChanges.status.${change.status}`)}
          </Badge>
          {change.classification ? (
            <Badge tone="info">
              {t(`pendingChanges.classification.${change.classification}`, {
                defaultValue: change.classification,
              })}
            </Badge>
          ) : null}
          {change.selfBenefit ? <Badge tone="danger">{t('pendingChanges.selfBenefit')}</Badge> : null}
          {change.lockoutRisk ? <Badge tone="danger">{t('pendingChanges.lockoutRisk')}</Badge> : null}
          <span className="pending-card__when"><DateText value={change.createdAt} withTime /></span>
        </div>
        <p className="pending-card__meta">
          {change.makerName
            ? t('pendingChanges.proposedBy', { name: change.makerName })
            : null}
          {change.checkerName
            ? ` · ${t('pendingChanges.checkedBy', { name: change.checkerName })}`
            : null}
        </p>
        {change.reasons.length ? (
          <div className="pending-card__reasons">
            <span className="pending-card__label">{t('pendingChanges.reasons')}</span>
            <ul>
              {change.reasons.map((reason) => <li key={reason}>{reason}</li>)}
            </ul>
          </div>
        ) : null}
        <div>
          <span className="pending-card__label">{t('pendingChanges.diff')}</span>
          <PendingChangeDiff diff={change.diff} />
        </div>
        {change.decisionNote ? (
          <p className="pending-card__meta">
            {t('pendingChanges.decisionNote')}: {change.decisionNote}
          </p>
        ) : null}
        {waiting ? (
          <div className="pending-card__actions">
            {mine ? (
              <Button variant="secondary" disabled={busy} onClick={() => onDecide(change, 'cancel')}>
                {t('pendingChanges.cancelMine')}
              </Button>
            ) : (
              <>
                <Button disabled={busy} onClick={() => onDecide(change, 'approve')}>
                  {t('pendingChanges.approve')}
                </Button>
                <Button variant="danger" disabled={busy} onClick={() => onDecide(change, 'reject')}>
                  {t('pendingChanges.reject')}
                </Button>
              </>
            )}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
