import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, Dialog, EmptyState, SkeletonRows, Table, useToast, type Column } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { queries } from '../../../shared/api/queries';
import type { AutomationRun, AutomationRunDetail, AutomationStep } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';
import { formatDateTime } from '../../../shared/format';
import { AutomationTabs } from './AutomationTabs';
import './automation.css';

/**
 * What the automations actually did. A run is a row that outlived the process that started it, so this
 * screen is the record: which event woke it, which step failed and why, and the two things a person can
 * do about it - cancel a run that is still going, replay a step that died.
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

function duration(run: AutomationRun): string {
  if (!run.startedAt) return '—';
  const end = run.finishedAt ? new Date(run.finishedAt).getTime() : Date.now();
  const ms = end - new Date(run.startedAt).getTime();
  if (ms < 1000) return `${ms} ms`;
  return `${Math.round(ms / 1000)} s`;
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
    if (!wf) return id.slice(0, 8);
    return (i18n.language === 'ar' ? wf.nameAr : wf.nameEn) || wf.nameEn;
  };

  const columns: Column<AutomationRun>[] = [
    { key: 'when', header: t('automation.runs.columns.started'), render: (r) => (r.startedAt ? formatDateTime(r.startedAt, i18n.language) : formatDateTime(r.createdAt, i18n.language)) },
    { key: 'workflow', header: t('automation.runs.columns.workflow'), render: (r) => workflowName(r.workflowId) },
    { key: 'status', header: t('common.status'), render: (r) => <Badge tone={TONE[r.status] ?? 'neutral'}>{t(`automation.runStatus.${r.status}`)}</Badge> },
    { key: 'paper', header: t('automation.runs.columns.paper'), render: (r) => (r.documentId ? <Link className="doc-number-link" to={`/documents/${r.documentId}`}>{r.documentId.slice(0, 8)}</Link> : '—') },
    { key: 'why', header: t('automation.runs.columns.why'), render: (r) => r.reasonCode ?? r.error ?? '—' },
    { key: 'took', header: t('automation.runs.columns.took'), render: (r) => duration(r) },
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
        <Dialog title={t('automation.runs.detailTitle')} onClose={() => setOpenRun(null)} actions={<Button variant="ghost" onClick={() => setOpenRun(null)}>{t('common.close')}</Button>}>
          {detail.isLoading || !detail.data ? (
            <SkeletonRows label={t('common.loading')} />
          ) : (
            <RunBody
              data={detail.data}
              lang={i18n.language}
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

function RunBody({ data, lang, onCancel, onReplay, cancelling, replaying }: {
  data: AutomationRunDetail;
  lang: string;
  onCancel: () => void;
  onReplay: (stepId: string) => void;
  cancelling: boolean;
  replaying: boolean;
}) {
  const { t } = useTranslation();
  const { run, workflow, event, steps } = data;
  const live = run.status === 'running' || run.status === 'waiting' || run.status === 'queued';
  const stepColumns: Column<AutomationStep>[] = [
    { key: 'seq', header: '#', render: (s) => String(s.seq) },
    { key: 'node', header: t('automation.runs.columns.node'), render: (s) => s.nodeId },
    { key: 'kind', header: t('automation.runs.columns.kind'), render: (s) => s.nodeKind },
    { key: 'status', header: t('common.status'), render: (s) => <Badge tone={TONE[s.status] ?? 'neutral'}>{t(`automation.stepStatus.${s.status}`)}</Badge> },
    { key: 'attempt', header: t('automation.runs.columns.attempt'), render: (s) => String(s.attempt) },
    { key: 'why', header: t('automation.runs.columns.why'), render: (s) => s.reasonCode ?? s.error ?? '—' },
    {
      key: 'act',
      header: '',
      render: (s) => (s.status === 'dead' || s.status === 'failed'
        ? <Button size="sm" variant="secondary" loading={replaying} onClick={() => onReplay(s.id)}>{t('automation.runs.replay')}</Button>
        : null),
    },
  ];
  return (
    <div className="automation-run">
      <dl className="automation-run__meta">
        <div><dt>{t('automation.runs.columns.workflow')}</dt><dd>{workflow ? (lang === 'ar' ? workflow.nameAr : workflow.nameEn) : '—'}</dd></div>
        <div><dt>{t('common.status')}</dt><dd><Badge tone={TONE[run.status] ?? 'neutral'}>{t(`automation.runStatus.${run.status}`)}</Badge></dd></div>
        <div><dt>{t('automation.runs.columns.event')}</dt><dd>{event ? event.type : '—'}</dd></div>
        <div><dt>{t('automation.runs.columns.paper')}</dt><dd>{run.documentId ? <Link to={`/documents/${run.documentId}`}>{run.documentId.slice(0, 8)}</Link> : '—'}</dd></div>
        {run.reasonCode && <div><dt>{t('automation.runs.columns.why')}</dt><dd>{run.reasonCode}</dd></div>}
        {run.error && <div><dt>{t('automation.runs.columns.error')}</dt><dd>{run.error}</dd></div>}
      </dl>
      {live && (
        <div className="automation-run__actions">
          <Button variant="danger" loading={cancelling} onClick={onCancel}>{t('automation.runs.cancel')}</Button>
        </div>
      )}
      {steps.length === 0 ? <EmptyState title={t('automation.runs.noSteps')} /> : <Table columns={stepColumns} rows={steps} rowKey={(s) => s.id} />}
    </div>
  );
}
