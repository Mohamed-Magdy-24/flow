import { useEffect } from 'react';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import { type RuleBody, type WhyRow } from '../../../shared/api/types';
import { useApiError, useFieldErrors } from '../../../shared/hooks/useApiError';
import { usePendingOutcomeNotice } from '../usePendingChanges';
import { type ConditionDraft, emptyCondition } from './ruleDraft';
import { toCondition } from './ToCondition';

interface RulesView {
  filter: string; showGenerated: boolean; draft: RuleBody | null; condition: ConditionDraft;
  editingId: string | null; whyUser: string; whyPaper: string; whyAction: string;
  why: WhyRow[] | null; whoUser: string;
  /** The sentences for the parts of the rule the server refused, keyed by the path it named. */
  saveError: { [path: string]: string } | null;
}

export function useRulesController(mayWrite: boolean) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const noticePending = usePendingOutcomeNotice();
  const { state, setter } = useViewModelState<RulesView>(() => ({
    filter: '', showGenerated: false, draft: null, condition: emptyCondition(), editingId: null,
    whyUser: '', whyPaper: '', whyAction: 'documents.viewAmount', why: null, whoUser: '', saveError: null,
  }));
  const { filter, showGenerated, draft, condition, editingId, whyUser, whyPaper, whyAction, why, whoUser, saveError } = state;
  const setSaveError = setter('saveError');
  const setDraftField = setter('draft');
  // Editing the rule spends the old refusal: it no longer describes what is on screen.
  const setDraft = useCallback((next: RuleBody | null) => { setDraftField(next); setSaveError(null); }, [setDraftField, setSaveError]);
  const setFilter = setter('filter'); const setShowGenerated = setter('showGenerated');
  const setCondition = setter('condition'); const setEditingId = setter('editingId');
  const setWhyUser = setter('whyUser'); const setWhyPaper = setter('whyPaper'); const setWhyAction = setter('whyAction');
  const setWhy = setter('why'); const setWhoUser = setter('whoUser');
  const [search] = useSearchParams();
  const grantStepId = search.get('stepId');
  useEffect(() => {
    if (!grantStepId || !mayWrite) return;
    setEditingId(null);
    setDraft({ subject: { kind: 'person' }, action: 'documents.approve', resource: { kind: 'step', stepId: grantStepId }, effect: 'allow' });
    setCondition(emptyCondition());
  }, [grantStepId, mayWrite, setCondition, setDraft, setEditingId]);
  const save = useMutation({
    mutationFn: async () => {
      if (!draft) return;
      const body: RuleBody = { ...draft, condition: toCondition(condition), expiresAt: draft.expiresAt ? new Date(draft.expiresAt).toISOString() : null };
      return editingId ? queries.updateRule(editingId, body) : queries.createRule(body);
    },
    onSuccess: async (result) => {
      setDraft(null); setEditingId(null); setSaveError(null);
      if (!(await noticePending(result))) toast('success', t('rules.saved'));
      await queryClient.invalidateQueries({ queryKey: ['rules'] }); await queryClient.invalidateQueries({ queryKey: ['rules-history'] });
    },
    onError: (e) => {
      // The refused part of the rule keeps its own sentence; the banner says the rule was not saved.
      setSaveError(fieldErrors(e));
      toast('error', apiError(e));
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => queries.deleteRule(id),
    onSuccess: async (result) => { if (!(await noticePending(result))) toast('success', t('rules.deleted')); await queryClient.invalidateQueries({ queryKey: ['rules'] }); await queryClient.invalidateQueries({ queryKey: ['rules-history'] }); },
    onError: (e) => toast('error', apiError(e)),
  });
  const askWhy = useMutation({
    mutationFn: () => queries.rulesWhy({ userId: whyUser, ...(whyPaper ? { documentId: whyPaper } : {}), ...(whyAction ? { action: whyAction } : {}) }),
    onSuccess: (answer) => setWhy(answer.rows),
    onError: (e) => toast('error', apiError(e)),
  });
  return { filter, setFilter, showGenerated, setShowGenerated, draft, setDraft, condition, setCondition, editingId, setEditingId, saveError, clearSaveError: () => setSaveError(null),
    whyUser, setWhyUser, whyPaper, setWhyPaper, whyAction, setWhyAction, why, setWhy, whoUser, setWhoUser, save, remove, askWhy };
}
