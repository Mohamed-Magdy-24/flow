import { useTranslation } from 'react-i18next';
import { Badge, Button, EmptyState, Table } from '../../../../design-system/components';
import { AutomationRunStatus, type AutomationRunDetail } from '../../../../shared/api/types';
import { RunVerdict } from './RunVerdict';
import { useRunStepColumns } from './useRunStepColumns';
import { Link } from 'react-router-dom';
import { DateText } from '../../../../shared/DateText';
import '.././automation.css';
import { TONE } from './runStatus';
import { duration } from './Duration';
import { short } from './Short';

export function RunBody({ data, lang, reasonText, onCancel, onReplay, cancelling, replaying }: {
  data: AutomationRunDetail;
  lang: string;
  reasonText: (code: string | null) => string;
  onCancel: () => void;
  onReplay: (stepId: string) => void;
  cancelling: boolean;
  replaying: boolean;
}) {
  const { t } = useTranslation();
  const { run, workflow, version, event, steps, document: paper, actorName } = data;
  const stepColumns = useRunStepColumns({ data, lang, reasonText, onReplay, replaying });
  const live = run.status === AutomationRunStatus.Running || run.status === AutomationRunStatus.Waiting || run.status === AutomationRunStatus.Queued;

  const eventPayload = (event?.payload ?? {}) as { trigger?: {[key: string]: unknown}; event?: {[key: string]: unknown} };
  const eventText = eventPayload.event && Object.keys(eventPayload.event).length
    ? short(JSON.stringify(eventPayload.event), 200)
    : short(JSON.stringify(eventPayload.trigger ?? {}), 200);

  return (
    <div className="automation-run">
      <p className="automation-run__verdict"><RunVerdict data={data} lang={lang} reasonText={reasonText} /></p>

      <dl className="automation-run__meta">
        <div><dt>{t('automation.runs.columns.workflow')}</dt><dd>{workflow ? (lang === 'ar' ? workflow.nameAr : workflow.nameEn) : '—'}</dd></div>
        <div><dt>{t('automation.workflows.version')}</dt><dd>{version ? `v${version.versionNo}` : '—'}</dd></div>
        <div><dt>{t('common.status')}</dt><dd><Badge tone={TONE[run.status] ?? 'neutral'}>{t(`automation.runStatus.${run.status}`)}</Badge></dd></div>
        <div>
          <dt>{t('automation.runs.columns.paper')}</dt>
          <dd>{paper ? <Link to={`/documents/${paper.id}`}>{paper.number ?? t('automation.runs.draftPaper')}</Link> : '—'}{run.paperCount > 1 ? ` · ${t('automation.runs.papersRaised', { count: run.paperCount })}` : ''}</dd>
        </div>
        <div><dt>{t('automation.runs.actsAs')}</dt><dd>{actorName ?? '—'}</dd></div>
        <div><dt>{t('automation.runs.columns.started')}</dt><dd><DateText value={run.startedAt ?? run.createdAt} withTime /></dd></div>
        <div><dt>{t('automation.runs.columns.took')}</dt><dd>{duration(run, (k, o) => String(o ? t(k, o) : t(k)))}</dd></div>
      </dl>

      <div className="automation-run__event">
        <p className="automation-run__eventHead">
          {t('automation.runs.columns.event')}: {event ? t(`automation.triggerKind.${event.type}`, { defaultValue: event.type }) : '—'}
          {event ? <> · <DateText value={event.occurredAt} withTime /></> : null}
        </p>
        <p className="automation-run__eventBody">{eventText || '—'}</p>
      </div>

      {live && (
        <div className="automation-run__actions">
          <Button variant="danger" loading={cancelling} onClick={onCancel}>{t('automation.runs.cancel')}</Button>
        </div>
      )}
      {steps.length === 0 ? <EmptyState title={t('automation.runs.noSteps')} /> : <Table columns={stepColumns} rows={steps} rowKey={(s) => s.id} />}
    </div>
  );
}
