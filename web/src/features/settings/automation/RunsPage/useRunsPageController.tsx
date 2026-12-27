import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../../../design-system/components';
import { queries } from '../../../../shared/api/queries';
import { useApiError } from '../../../../shared/hooks/useApiError';
import '.././automation.css';
import { useRunsColumns } from './useRunsColumns';

export function useRunsPageController() {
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

  const { columns, reasonText } = useRunsColumns({ workflows: workflows.data?.items ?? [], setOpenRun });

  return { t, i18n, status, setStatus, workflowId, setWorkflowId, openRun, setOpenRun, workflows, runs, detail, cancel, replay, reasonText, columns };
}
