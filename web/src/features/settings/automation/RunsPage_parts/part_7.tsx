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
