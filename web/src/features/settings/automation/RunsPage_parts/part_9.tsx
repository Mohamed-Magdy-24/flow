import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, Dialog, EmptyState, SkeletonRows, Table, useToast, type Column } from '../../../../design-system/components';
import { PageHeader } from '../../../../layout/PageHeader';
import { queries } from '../../../../shared/api/queries';
import type { AutomationAttempt, AutomationDefinition, AutomationRun, AutomationRunDetail, AutomationStep } from '../../../../shared/api/types';
import { useApiError } from '../../../../shared/hooks/useApiError';
import { DateText } from '../../../../shared/DateText';
import { AutomationTabs } from '.././AutomationTabs';
import '.././automation.css';
import { TONE } from './part_1';
import { duration } from './part_2';
import { didLine } from './part_3';
import { returnedLine } from './part_4';
import { short } from './part_5';
import { nodeLabel } from './part_8';
import { lastAttempt } from './part_10';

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
  const { run, workflow, version, event, steps, document: paper, cancelledByName, actorName } = data;
  const live = run.status === 'running' || run.status === 'waiting' || run.status === 'queued';
  const waitingStep = steps.find((s) => s.status === 'waiting');
  const deadStep = steps.find((s) => s.status === 'dead');
  const failedStep = steps.find((s) => s.status === 'failed');
  const stoppedAt = deadStep ?? failedStep ?? waitingStep;

  /** The one line that says what happened and what to do about it, without opening anything. A node,
   *  so the date a waiting run stands under is its own isolated run inside the sentence. */
  const verdict = (): ReactNode => {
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
  };

  const stepColumns: Column<AutomationStep>[] = [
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
        const retrying = s.status === 'failed' && s.nextAttemptAt !== null;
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
      render: (s) => (s.status === 'dead' || s.status === 'failed'
        ? <Button size="sm" variant="secondary" loading={replaying} onClick={() => onReplay(s.id)}>{t('automation.runs.replay')}</Button>
        : null),
    },
  ];

  const eventPayload = (event?.payload ?? {}) as { trigger?: {[key: string]: unknown}; event?: {[key: string]: unknown} };
  const eventText = eventPayload.event && Object.keys(eventPayload.event).length
    ? short(JSON.stringify(eventPayload.event), 200)
    : short(JSON.stringify(eventPayload.trigger ?? {}), 200);

  return (
    <div className="automation-run">
      <p className="automation-run__verdict">{verdict()}</p>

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
