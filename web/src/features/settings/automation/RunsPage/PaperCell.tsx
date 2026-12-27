import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { AutomationRun } from '../../../../shared/api/types';
import '.././automation.css';

export function PaperCell({ run }: { run: AutomationRun }) {
  const { t } = useTranslation();
  if (!run.documentId) return <>—</>;
  return (
    <span className="automation-run__paper">
      <Link className="doc-number-link" to={`/documents/${run.documentId}`}>{run.documentNumber ?? t('automation.runs.draftPaper')}</Link>
      {run.paperCount > 1 ? <span className="automation-run__paperMore">{t('automation.runs.papersRaised', { count: run.paperCount })}</span> : null}
    </span>
  );
}
