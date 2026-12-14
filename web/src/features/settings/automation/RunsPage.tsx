import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, Dialog, EmptyState, SkeletonRows, Table, useToast, type Column } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { queries } from '../../../shared/api/queries';
import type { AutomationAttempt, AutomationDefinition, AutomationRun, AutomationRunDetail, AutomationStep } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';
import { DateText } from '../../../shared/DateText';
import { AutomationTabs } from './AutomationTabs';
import './automation.css';

/**
 * What the automations actually did. A run is a row that outlived the process that started it, so this
 * screen is the record: which event woke it, which step failed and why, what that step sent and what came
 * back, and the two things a person can do about it - cancel a run that is still going, replay a step that
 * died. Everything the reader needs is on the page; nothing is behind a click.
 */
const STATUSES = ['queued', 'running', 'waiting', 'succeeded', 'failed', 'cancelled'] as const;
const TONE: Record<string, 'success' | 'warning' | 'danger' | 'neutral'> = {
  succeeded: 'success',
  failed: 'danger',
  running: 'warning',
  waiting: 'warning',
  cancelled: 'neutral',
  queued: 'neutral',
};

/** How long a run took, in the reader's units: a duration is a value a person reads, like a date. */
function duration(run: AutomationRun, t: (k: string, o?: Record<string, unknown>) => string): string {
  if (!run.startedAt) return '—';
  const end = run.finishedAt ? new Date(run.finishedAt).getTime() : Date.now();
  const ms = end - new Date(run.startedAt).getTime();
  if (ms < 1000) return t('automation.runs.durationMs', { value: ms });
  if (ms < 60_000) return t('automation.runs.durationSeconds', { value: Math.round(ms / 1000) });
  return t('automation.runs.durationMinutes', { value: Math.round(ms / 60_000) });
}

/**
 * What a step did, in a person's words. A call shows the whole address it called; a wait says what it
 * waited for; a step that touched a paper says so. A machine's own payload never reaches this column.
 */
function didLine(
  step: AutomationStep,
  attempt: AutomationAttempt | undefined,
  t: (k: string, o?: Record<string, unknown>) => string,
): { node: ReactNode; title: string | undefined; isCall: boolean } {
  const request = (attempt?.request ?? null) as Record<string, unknown> | null;
  const method = request && typeof request.method === 'string' ? request.method : '';
  const url = request && typeof request.url === 'string' ? request.url : '';
  // The body travels with the address: "what did it send" is the address and the fields in it, and a
  // person checking an automation against an outside system needs both on the same line.
  if (method || url) {
    const body = request && request.body !== undefined ? ` ${JSON.stringify(request.body)}` : '';
    const wire = `${method} ${url}${body}`.trim();
    return { node: wire, title: wire, isCall: true };
  }
  if (step.nodeKind === 'wait') {
    const until = (request && typeof request.until === 'string' ? request.until : null) ?? step.waitUntil;
    if (!until) return { node: String(t('automation.runs.didWaitShort')), title: undefined, isCall: false };
    // The sentence keeps its own order and the date arrives as a run, not as words inside it.
    return {
      node: <Trans i18nKey="automation.runs.didWait" components={{ date: <DateText value={until} withTime /> }} />,
      title: undefined,
      isCall: false,
    };
  }
  if (step.output && typeof step.output.paperId === 'string') return { node: String(t('automation.runs.didRaisePaper')), title: undefined, isCall: false };
  if (step.nodeKind === 'trigger') return { node: String(t('automation.runs.didStart')), title: undefined, isCall: false };
  return { node: String(t('automation.runs.didNothing')), title: undefined, isCall: false };
}

/** What came back: the status and the first of the body, or the failure the call ended on. */
function returnedLine(attempt: AutomationAttempt | undefined): string {
  if (!attempt) return '—';
  if (attempt.responseStatus !== null) return `${attempt.responseStatus} ${short(attempt.responseBody ?? '')}`.trim();
  return attempt.error ? short(attempt.error) : '—';
}

function short(text: string, max = 120): string {
  const oneLine = text.replace(/\s+/g, ' ').trim();
  return oneLine.length > max ? `${oneLine.slice(0, max)}…` : oneLine;
}

export function RunsPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('');
  const [workflowId, setWorkflowId] = useState('');
  const [openRun, setOpenRun] = useState<string | null>(null);

  const workflows = useQuery({ queryKey: ['automation-workflows'], queryFn: queries.automationWorkflows });
  const runs = useQuery({
    queryKey: ['automation-runs', status, workflowId],
    queryFn: () => queries.automationRuns({ ...(status ? { status } : {}), ...(workflowId ? { workflowId } : {}), limit: 100 }),
  });
  const detail = useQuery({
    queryKey: ['automation-run', openRun],
    queryFn: () => queries.automationRun(openRun as string),
    enabled: openRun !== null,
  });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['automation-runs'] });
    if (openRun) await queryClient.invalidateQueries({ queryKey: ['automation-run', openRun] });
  };
  const cancel = useMutation({
    mutationFn: (id: string) => queries.cancelAutomationRun(id),
    onSuccess: async () => { toast('success', t('automation.runs.cancelled')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const replay = useMutation({
    mutationFn: (stepId: string) => queries.replayAutomationStep(stepId),
    onSuccess: async () => { toast('success', t('automation.runs.replayed')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });

  const workflowName = (id: string) => {
    const wf = workflows.data?.items.find((x) => x.id === id);
    if (!wf) return t('automation.runs.workflowGone');
    return (i18n.language === 'ar' ? wf.nameAr : wf.nameEn) || wf.nameEn;
  };

  /** A reason code is shown as the catalogue's sentence, never as the code. */
  const reasonText = (code: string | null): string => (code ? t(`errors.detail.${code}`, { defaultValue: t('automation.runs.reasonUnknown') }) : '');

  const columns: Column<AutomationRun>[] = [
    { key: 'when', header: t('automation.runs.columns.started'), render: (r) => <DateText value={r.startedAt ?? r.createdAt} withTime /> },
    { key: 'workflow', header: t('automation.runs.columns.workflow'), render: (r) => workflowName(r.workflowId) },
    { key: 'version', header: t('automation.workflows.version'), render: (r) => (r.versionNo ? `v${r.versionNo}` : '—') },
    { key: 'status', header: t('common.status'), render: (r) => <Badge tone={TONE[r.status] ?? 'neutral'}>{t(`automation.runStatus.${r.status}`)}</Badge> },
    { key: 'paper', header: t('automation.runs.columns.paper'), render: (r) => <PaperCell run={r} /> },
    { key: 'why', header: t('automation.runs.columns.why'), render: (r) => reasonText(r.reasonCode) || (r.error ? t('automation.runs.reasonUnknown') : '—') },
    { key: 'took', header: t('automation.runs.columns.took'), render: (r) => duration(r, (k, o) => String(o ? t(k, o) : t(k))) },
    {
      key: 'open',
      header: '',
      render: (r) => <Button size="sm" variant="secondary" onClick={() => setOpenRun(r.id)}>{t('automation.runs.open')}</Button>,
    },
  ];

  return (
    <>
      <PageHeader title={t('automation.title')} subtitle={t('automation.runs.subtitle')} />
      <AutomationTabs active="runs" />
      <Card flush>
        <div className="automation-filters">
          <label>
            <span className="field__label">{t('common.status')}</span>
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('common.status')}>
              <option value="">{t('automation.runs.anyStatus')}</option>
              {STATUSES.map((s) => <option key={s} value={s}>{t(`automation.runStatus.${s}`)}</option>)}
            </select>
          </label>
          <label>
            <span className="field__label">{t('automation.runs.columns.workflow')}</span>
            <select className="input" value={workflowId} onChange={(e) => setWorkflowId(e.target.value)} aria-label={t('automation.runs.columns.workflow')}>
              <option value="">{t('automation.runs.anyWorkflow')}</option>
              {(workflows.data?.items ?? []).map((w) => (
                <option key={w.id} value={w.id}>{(i18n.language === 'ar' ? w.nameAr : w.nameEn) || w.nameEn}</option>
              ))}
            </select>
          </label>
        </div>
        {runs.isLoading ? (
          <SkeletonRows label={t('common.loading')} />
        ) : runs.isError ? (
          <EmptyState tone="error" title={t('errors.unknown')} action={<Button variant="secondary" onClick={() => void runs.refetch()}>{t('common.retry')}</Button>} />
        ) : (
          (runs.data?.items.length ?? 0) === 0
            ? <EmptyState title={t('automation.runs.empty')} />
            : <Table columns={columns} rows={runs.data?.items ?? []} rowKey={(r) => r.id} />
        )}
      </Card>

      {openRun && (
        <Dialog wide title={t('automation.runs.detailTitle')} onClose={() => setOpenRun(null)} actions={<Button variant="ghost" onClick={() => setOpenRun(null)}>{t('common.close')}</Button>}>
          {detail.isLoading || !detail.data ? (
            <SkeletonRows label={t('common.loading')} />
          ) : (
            <RunBody
              data={detail.data}
              lang={i18n.language}
              reasonText={reasonText}
              onCancel={() => cancel.mutate(openRun)}
              onReplay={(id) => replay.mutate(id)}
              cancelling={cancel.isPending}
              replaying={replay.isPending}
            />
          )}
        </Dialog>
      )}
    </>
  );
}

/** The paper a run stands for: its number, opening the paper, and how many it raised. */
function PaperCell({ run }: { run: AutomationRun }) {
  const { t } = useTranslation();
  if (!run.documentId) return <>—</>;
  return (
    <span className="automation-run__paper">
      <Link className="doc-number-link" to={`/documents/${run.documentId}`}>{run.documentNumber ?? t('automation.runs.draftPaper')}</Link>
      {run.paperCount > 1 ? <span className="automation-run__paperMore">{t('automation.runs.papersRaised', { count: run.paperCount })}</span> : null}
    </span>
  );
}

/** The card's name on the canvas, so a step reads as what it did rather than as an id. */
function nodeLabel(definition: AutomationDefinition | null, nodeId: string, lang: string, fallback: string): string {
  const node = definition?.nodes.find((n) => n.id === nodeId);
  if (!node) return fallback;
  const label = lang === 'ar' ? node.labelAr || node.labelEn : node.labelEn || node.labelAr;
  return label || node.kind;
}

function RunBody({ data, lang, reasonText, onCancel, onReplay, cancelling, replaying }: {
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

  const eventPayload = (event?.payload ?? {}) as { trigger?: Record<string, unknown>; event?: Record<string, unknown> };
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

/** The attempt that says what the step last did: the newest one that actually ran. */
function lastAttempt(step: AutomationStep): AutomationAttempt | undefined {
  if (!step.attempts.length) return undefined;
  return [...step.attempts].sort((a, b) => b.attemptNo - a.attemptNo)[0];
}
