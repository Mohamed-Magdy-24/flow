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
import { STATUSES } from './part_0';
import { TONE } from './part_1';
import { duration } from './part_2';
import { PaperCell } from './part_7';
import { RunBody } from './part_9';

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
