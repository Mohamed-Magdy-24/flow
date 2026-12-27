import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import { type RuleBody, type WhyRow } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';
import { usePendingOutcomeNotice } from '../usePendingChanges';
import { type ConditionDraft, emptyCondition } from './ruleDraft';
import { toCondition } from './ToCondition';

export function useRulesController(mayWrite: boolean) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const noticePending = usePendingOutcomeNotice();
  const [filter, setFilter] = useState('');
  const [showGenerated, setShowGenerated] = useState(false);
  const [draft, setDraft] = useState<RuleBody | null>(null);
  const [condition, setCondition] = useState<ConditionDraft>(emptyCondition());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search] = useSearchParams();
  const grantStepId = search.get('stepId');
  useEffect(() => {
    if (!grantStepId || !mayWrite) return;
    setEditingId(null);
    setDraft({ subject: { kind: 'person' }, action: 'documents.approve', resource: { kind: 'step', stepId: grantStepId }, effect: 'allow' });
    setCondition(emptyCondition());
  }, [grantStepId, mayWrite]);
  const [whyUser, setWhyUser] = useState('');
  const [whyPaper, setWhyPaper] = useState('');
  const [whyAction, setWhyAction] = useState('documents.viewAmount');
  const [why, setWhy] = useState<WhyRow[] | null>(null);
  const [whoUser, setWhoUser] = useState('');
  const save = useMutation({
    mutationFn: async () => {
      if (!draft) return;
      const body: RuleBody = { ...draft, condition: toCondition(condition), expiresAt: draft.expiresAt ? new Date(draft.expiresAt).toISOString() : null };
      return editingId ? queries.updateRule(editingId, body) : queries.createRule(body);
    },
    onSuccess: async (result) => {
      setDraft(null); setEditingId(null);
      if (!(await noticePending(result))) toast('success', t('rules.saved'));
      await queryClient.invalidateQueries({ queryKey: ['rules'] }); await queryClient.invalidateQueries({ queryKey: ['rules-history'] });
    },
    onError: (e) => toast('error', apiError(e)),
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
  return { filter, setFilter, showGenerated, setShowGenerated, draft, setDraft, condition, setCondition, editingId, setEditingId,
    whyUser, setWhyUser, whyPaper, setWhyPaper, whyAction, setWhyAction, why, setWhy, whoUser, setWhoUser, save, remove, askWhy };
}
