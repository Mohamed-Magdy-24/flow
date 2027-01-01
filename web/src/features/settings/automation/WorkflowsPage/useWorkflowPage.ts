import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../../../../shared/hooks/useViewModelState';
import { type Dispatch, type SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../../../design-system/components';
import { queries } from '../../../../shared/api/queries';
import { useApiError, useFieldErrors } from '../../../../shared/hooks/useApiError';
import type { WorkflowForm } from './WorkflowViews';

const EMPTY_FORM: WorkflowForm = { nameEn: '', nameAr: '', siteId: '', ownerUserId: '', actingUserId: '' };

export function useWorkflowPageData(enabled: boolean) {
  const list = useQuery({ queryKey: ['automation-workflows'], queryFn: queries.automationWorkflows, enabled });
  const overview = useQuery({ queryKey: ['automation-overview'], queryFn: queries.automationOverview, enabled });
  const sites = useQuery({ queryKey: ['sites'], queryFn: queries.sites });
  const users = useQuery({ queryKey: ['users'], queryFn: queries.users });
  return { list, overview, sites, users };
}

export function useWorkflowActions(form: WorkflowForm, setForm: Dispatch<SetStateAction<WorkflowForm>>) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['automation-workflows'] });
    await queryClient.invalidateQueries({ queryKey: ['automation-overview'] });
  };
  const create = useMutation({
    mutationFn: () => queries.createAutomationWorkflow({
      nameEn: form.nameEn.trim(), nameAr: form.nameAr.trim(), siteId: form.siteId || null,
      ownerUserId: form.ownerUserId, actingUserId: form.actingUserId,
    }),
    onSuccess: async () => {
      setForm(EMPTY_FORM);
      toast('success', t('settings.saved'));
      await refresh();
    },
    onError: (e) => toast('error', apiError(e)),
  });
  const actionOptions = (message: string) => ({
    onSuccess: async () => { toast('success', t(message)); await refresh(); },
    onError: (e: unknown) => toast('error', apiError(e)),
  });
  const publish = useMutation({ mutationFn: (id: string) => queries.publishAutomationWorkflow(id), ...actionOptions('automation.workflows.published') });
  const pause = useMutation({ mutationFn: (id: string) => queries.pauseAutomationWorkflow(id), ...actionOptions('automation.workflows.paused') });
  const resume = useMutation({ mutationFn: (id: string) => queries.resumeAutomationWorkflow(id), ...actionOptions('automation.workflows.resumed') });
  const archive = useMutation({ mutationFn: (id: string) => queries.archiveAutomationWorkflow(id), ...actionOptions('automation.workflows.archived') });
  return { create, createFields: fieldErrors(create.error), publish, pause, resume, archive };
}

export function useWorkflowForm() {
  const { state, setter } = useViewModelState({ form: EMPTY_FORM });
  return [state.form, setter('form')] as const;
}
