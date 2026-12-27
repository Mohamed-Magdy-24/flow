import { useTranslation } from 'react-i18next';
import { Badge, Button, type Column } from '../../../../design-system/components';
import type { AutomationRun } from '../../../../shared/api/types';
import { DateText } from '../../../../shared/DateText';
import { TONE } from './runStatus';
import { duration } from './Duration';
import { PaperCell } from './PaperCell';

interface RunsColumnsInput {
  workflows: { id: string; nameEn: string; nameAr: string }[];
  setOpenRun: (id: string) => void;
}

/** Runs table columns plus the reason-code sentence resolver. */
export function useRunsColumns({ workflows, setOpenRun }: RunsColumnsInput) {
  const { t, i18n } = useTranslation();
  const workflowName = (id: string) => {
    const wf = workflows.find((x) => x.id === id);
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

  return { columns, reasonText };
}
