import { Button, Card, Dialog, EmptyState, SkeletonRows, Table } from '../../../../design-system/components';
import { PageHeader } from '../../../../layout/PageHeader';
import { AutomationTabs } from '.././AutomationTabs';
import '.././automation.css';
import { STATUSES } from './runStatus';
import { RunBody } from './RunBody';
import { useRunsPageController } from './useRunsPageController';
import type { AutomationRunStatus } from '../../../../shared/api/types';

export function RunsPage() {
  const c = useRunsPageController();
  const { t, i18n, status, setStatus, workflowId, setWorkflowId, openRun, setOpenRun, workflows, runs, detail, cancel, replay, reasonText, columns } = c;
  return (
    <>
      <PageHeader title={t('automation.title')} subtitle={t('automation.runs.subtitle')} />
      <AutomationTabs active="runs" />
      <Card flush>
        <div className="automation-filters">
          <label>
            <span className="field__label">{t('common.status')}</span>
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value as AutomationRunStatus | '')} aria-label={t('common.status')}>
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
