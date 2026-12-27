import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { api } from '../../shared/api/client';
import type { BudgetLine } from '../../shared/api/types';
import { useApiError } from '../../shared/hooks/useApiError';
import { appLocale } from '../../shared/format';

export interface BudgetGroup {
  departmentId: string;
  name: string;
  lines: BudgetLine[];
  allocated: number;
  spent: number;
  consumed: number;
  remaining: number;
  currency: string;
}

interface BudgetsView { year: number; draft: { [key: string]: string } }

export function useBudgetsPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const { state, setter } = useViewModelState<BudgetsView>(() => ({ year: new Date().getFullYear(), draft: {} }));
  const { year, draft } = state;
  const setYear = setter('year'); const setDraft = setter('draft');
  const budgets = useQuery({
    queryKey: ['budgets', year],
    queryFn: () => api<{ items: BudgetLine[] }>(`/budgets?year=${year}`),
  });
  const save = useMutation({
    mutationFn: (line: BudgetLine) => api('/budgets', {
      method: 'PUT',
      body: {
        departmentId: line.departmentId,
        docTypeId: line.docTypeId,
        fiscalYear: line.fiscalYear,
        allocated: Number(draft[`${line.departmentId}:${line.docTypeId}`] ?? line.allocated),
        currency: line.currency,
      },
    }),
    onSuccess: async () => {
      toast('success', t('budgets.saved'));
      await queryClient.invalidateQueries({ queryKey: ['budgets'] });
    },
    onError: (error) => toast('error', apiError(error)),
  });
  const lang = appLocale(i18n.language);
  return { t, lang, year, setYear, draft, setDraft, budgets, save };
}
