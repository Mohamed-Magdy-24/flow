import { useTranslation } from 'react-i18next';
import { Badge, Button, type Column } from '../../../../design-system/components';
import { AutomationStepStatus, type AutomationRunDetail, type AutomationStep } from '../../../../shared/api/types';
import { TONE } from './runStatus';
import { didLine } from './DidLine';
import { returnedLine } from './ReturnedLine';
import { nodeLabel } from './NodeLabel';
import { lastAttempt } from './LastAttempt';

/** Step table columns for a run detail; labels resolve through i18n at render. */
export function useRunStepColumns({ data, lang, reasonText, onReplay, replaying }: {
  data: AutomationRunDetail;
  lang: string;
  reasonText: (code: string | null) => string;
  onReplay: (stepId: string) => void;
  replaying: boolean;
}): Column<AutomationStep>[] {
  const { t } = useTranslation();
  const { version } = data;
  return [
    { key: 'seq', header: '#', render: (s) => String(s.seq) },
    { key: 'node', header: t('automation.runs.columns.node'), render: (s) => nodeLabel(version?.definition ?? null, s.nodeId, lang, t('automation.runs.nodeGone')) },
    { key: 'kind', header: t('automation.runs.columns.kind'), render: (s) => t(`automation.nodeKind.${s.nodeKind}`, { defaultValue: s.nodeKind }) },
    {
      key: 'status',
      header: t('common.status'),
      render: (s) => {
        // A step that failed and has a retry scheduled is not waiting on a person: it is waiting on the
        // external system to answer. The label says so, and the status stays `failed`, because the queue
        // picks steps in (pending, failed) and a step moved to `waiting` would never run again.
        const retrying = s.status === AutomationStepStatus.Failed && s.nextAttemptAt !== null;
        return <Badge tone={retrying ? 'warning' : TONE[s.status] ?? 'neutral'}>{t(retrying ? 'automation.stepStatus.retrying' : `automation.stepStatus.${s.status}`)}</Badge>;
      },
    },
    { key: 'attempt', header: t('automation.runs.columns.attempt'), render: (s) => String(s.attempt) },
    { key: 'why', header: t('automation.runs.columns.why'), render: (s) => reasonText(s.reasonCode) || (s.error ? t('automation.runs.reasonUnknown') : '—') },
    {
      key: 'sent',
      header: t('automation.runs.columns.sent'),
      render: (s) => {
        const did = didLine(s, lastAttempt(s), (k, o) => String(o ? t(k, o) : t(k)));
        const call = did.isCall;
        const dropped = lastAttempt(s)?.droppedFields ?? [];
        return (
          <span className="automation-run__sent">
            <span className={call ? 'automation-run__wire automation-run__wire--call' : 'automation-run__did'} dir={call ? 'ltr' : undefined} title={did.title}>
              {did.node}
            </span>
            {dropped.length > 0 ? (
              // The field names are the body's own keys, left in Latin on purpose: the reader matches
              // this line against the JSON above it, and translating them would break the match.
              <span className="automation-run__dropped" title={t('automation.runs.leftOutHint')}>
                {t('automation.runs.leftOut', { fields: dropped.join(', ') })}
              </span>
            ) : null}
          </span>
        );
      },
    },
    { key: 'back', header: t('automation.runs.columns.back'), render: (s) => <span className="automation-run__wire automation-run__wire--raw" dir="ltr" title={returnedLine(lastAttempt(s))}>{returnedLine(lastAttempt(s))}</span> },
    {
      key: 'act',
      header: '',
      render: (s) => (s.status === AutomationStepStatus.Dead || s.status === AutomationStepStatus.Failed
        ? <Button size="sm" variant="secondary" loading={replaying} onClick={() => onReplay(s.id)}>{t('automation.runs.replay')}</Button>
        : null),
    },
  ];
}
