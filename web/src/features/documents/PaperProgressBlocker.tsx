import { useTranslation } from 'react-i18next';
import { Avatar } from '../../design-system/components/Avatar/Avatar';
import type { DocumentDetail } from '../../shared/api/types';
import { iso } from '../../shared/bidi';
import { documentStatusView } from './documentStatusView';
import './PaperProgressBlocker.css';

/**
 * Progress bar + blocker on the paper itself (#19/#20): stage x/y, percent
 * cleared, days left to the deadline, and the named, photographed person the
 * paper waits on. Reads the server's progress/blocker when present and falls
 * back to the fields older servers sent, so the bar never invents a stage.
 */
export function paperProgressOf(doc: DocumentDetail) {
  if (doc.progress) return doc.progress;
  const total = doc.workflowSteps.length;
  const statusView = documentStatusView(doc.status, doc.currentStep);
  const finished = statusView.finished;
  const stage = finished ? total : statusView.currentStage ?? 0;
  const cleared = finished ? total : Math.max(0, stage - 1);
  const hours = doc.deadline?.hoursLeft ?? null;
  return {
    stage,
    total,
    percent: total > 0 ? Math.round((cleared / total) * 100) : finished ? 100 : 0,
    daysLeft: hours === null ? null : hours >= 0 ? Math.ceil(hours / 24) : Math.floor(hours / 24),
    overdue: doc.deadline?.overdue ?? false,
  };
}

export function PaperProgressBlocker({ doc }: { doc: DocumentDetail }) {
  const { t } = useTranslation();
  const progress = paperProgressOf(doc);
  const blocker = doc.blocker ?? (documentStatusView(doc.status).inReview && doc.pendingHolders.length > 0
    ? { stage: doc.currentStep ?? progress.stage, roleCode: doc.stepRole, holders: doc.pendingHolders, waitingHours: doc.where?.hours ?? null, since: doc.where?.since ?? null }
    : null);
  if (progress.total === 0 && !blocker) return null;
  return (
    <div className="paper-progress">
      <div className="paper-progress__row">
        <span className="paper-progress__stage">{t('flow.stageOf', { n: progress.stage, total: progress.total })}</span>
        {progress.daysLeft !== null && (
          <span className={progress.overdue ? 'paper-progress__days paper-progress__days--overdue' : 'paper-progress__days'}>
            {progress.overdue
              ? t('flow.overdueDays', { days: Math.abs(progress.daysLeft) })
              : t('flow.daysLeft', { days: progress.daysLeft })}
          </span>
        )}
      </div>
      <div
        className="paper-progress__bar"
        role="progressbar"
        aria-label={t('flow.progressLabel')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
      >
        <span className="paper-progress__fill" style={{ width: `${progress.percent}%` }} />
      </div>
      {doc.quorum && doc.quorum.required > 1 && (
        <div className="paper-progress__blocker">
          <span className="paper-progress__blocked-label">{t('flow.quorum', { approved: doc.quorum.approved, required: doc.quorum.required })}</span>
        </div>
      )}
      {blocker && blocker.holders.length > 0 && (
        <div className="paper-progress__blocker">
          <span className="paper-progress__blocked-label">{t('flow.blockedBy')}</span>
          {blocker.holders.map((holder) => (
            <span key={holder.id} className="paper-progress__holder">
              <Avatar name={holder.name} userId={holder.id} hasPhoto={holder.hasAvatar} size={24} />
              <span>{iso(holder.name)}</span>
            </span>
          ))}
          {blocker.waitingHours !== null && blocker.waitingHours > 0 && (
            <span className="paper-progress__waiting">{t('flow.waitingHours', { hours: blocker.waitingHours })}</span>
          )}
        </div>
      )}
    </div>
  );
}
