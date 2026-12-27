import { useTranslation } from 'react-i18next';
import { Badge } from '../../design-system/components';
import { diffDirectionTone, type PendingDiffEntry } from './pendingChangeDto';

/** One line of a proposal: what it was, what it becomes, and which way access moves. */
export function PendingDiffRow({ entry }: { entry: PendingDiffEntry }) {
  const { t } = useTranslation();
  return (
    <li className="pending-diff__row">
      <span className="pending-diff__path" dir="ltr">{entry.path}</span>
      <Badge tone={diffDirectionTone(entry.direction)}>
        {t(`pendingChanges.direction.${entry.direction}`)}
      </Badge>
      <span className="pending-diff__values">
        <span className="pending-diff__before">
          <span className="pending-diff__label">{t('pendingChanges.before')}</span> {entry.before}
        </span>
        <span aria-hidden="true">←</span>
        <span className="pending-diff__after">
          <span className="pending-diff__label">{t('pendingChanges.after')}</span> {entry.after}
        </span>
      </span>
      {entry.reason ? <span className="pending-diff__reason">{entry.reason}</span> : null}
    </li>
  );
}

/** The whole recorded difference of a proposal, line by line. */
export function PendingChangeDiff({ diff }: { diff: PendingDiffEntry[] }) {
  const { t } = useTranslation();
  if (!diff.length) return <p className="pending-diff__empty">{t('pendingChanges.noDiff')}</p>;
  return (
    <ul className="pending-diff">
      {diff.map((entry, index) => (
        <PendingDiffRow key={`${entry.path}-${index}`} entry={entry} />
      ))}
    </ul>
  );
}
