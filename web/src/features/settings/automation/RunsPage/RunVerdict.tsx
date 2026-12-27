import { Trans, useTranslation } from 'react-i18next';
import type { AutomationRunDetail } from '../../../../shared/api/types';
import { DateText } from '../../../../shared/DateText';
import { nodeLabel } from './NodeLabel';

interface RunVerdictProps {
  data: AutomationRunDetail;
  lang: string;
  reasonText: (code: string | null) => string;
}

/** The one line that says what happened and what to do about it, without opening anything. A node,
 *  so the date a waiting run stands under is its own isolated run inside the sentence. */

export function RunVerdict({ data, lang, reasonText }: RunVerdictProps) {
  const { t } = useTranslation();
  const { run, version, steps, cancelledByName } = data;
  const waitingStep = steps.find((s) => s.status === 'waiting');
  const deadStep = steps.find((s) => s.status === 'dead');
  const failedStep = steps.find((s) => s.status === 'failed');
  const stoppedAt = deadStep ?? failedStep ?? waitingStep;
  const where = stoppedAt ? `${t('automation.runs.step')} ${stoppedAt.seq} · ${nodeLabel(version?.definition ?? null, stoppedAt.nodeId, lang, t('automation.runs.nodeGone'))}` : '';
  const why = stoppedAt ? reasonText(stoppedAt.reasonCode) || (stoppedAt.error ? t('automation.runs.reasonUnknown') : '') : '';
  if (run.status === 'cancelled') {
    return cancelledByName
      ? t('automation.runs.verdictCancelledBy', { name: cancelledByName })
      : t('automation.runs.verdictCancelled');
  }
  if (run.status === 'succeeded') return t('automation.runs.verdictSucceeded');
  if (run.status === 'failed') {
    return [t('automation.runs.verdictFailed', { where }), why, deadStep ? t('automation.runs.verdictReplay') : ''].filter(Boolean).join(' — ');
  }
  if (run.status === 'waiting') {
    const until = waitingStep?.waitUntil ?? null;
    return until ? (
      <Trans i18nKey="automation.runs.verdictWaiting" values={{ where }} components={{ date: <DateText value={until} withTime /> }} />
    ) : (
      t('automation.runs.verdictWaitingNoDate', { where })
    );
  }
  if (run.status === 'running' || run.status === 'queued') return t('automation.runs.verdictRunning');
  return reasonText(run.reasonCode) || (run.error ? t('automation.runs.reasonUnknown') : '');
}
