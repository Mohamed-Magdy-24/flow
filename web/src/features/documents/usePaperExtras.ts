import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { useApiError } from '../../shared/hooks/useApiError';

export interface PaperExtras {
  following: boolean;
  followerCount: number;
  amountWords: { ar: string; en: string } | null;
  qr: { link: string; modules: string[]; number: string | null };
}

export interface RecurringPaper {
  id: string; summary: string; cadence: string; active: boolean;
  nextRunAt: string; typeCode: string; typeNameEn: string; typeNameAr: string;
}

/** The extras read, the reader's recurring rules, and every mutation the panel offers. */
export function usePaperExtras(documentId: string) {
  const { t } = useTranslation();
  const apiError = useApiError();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { state, setter } = useViewModelState({ cadence: 'monthly' });
  const { cadence } = state; const setCadence = setter('cadence');
  const extras = useQuery({
    queryKey: ['paper-extras', documentId],
    queryFn: () => queries.paperExtras(documentId),
  });
  const recurring = useQuery({
    queryKey: ['recurring-papers'],
    queryFn: () => queries.recurringPapers(),
  });
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['paper-extras', documentId] });
    void queryClient.invalidateQueries({ queryKey: ['recurring-papers'] });
  };
  const follow = useMutation({
    mutationFn: (on: boolean) => queries.followPaper(documentId, on),
    onSuccess: invalidate,
    onError: (error) => toast('error', apiError(error)),
  });
  const makeRecurring = useMutation({
    mutationFn: () => queries.makeRecurring(documentId, cadence),
    onSuccess: () => { invalidate(); toast('success', t('detail.extras.recurringMade')); },
    onError: (error) => toast('error', apiError(error)),
  });
  const toggleRecurring = useMutation({
    mutationFn: (rule: RecurringPaper) => queries.setRecurringActive(rule.id, !rule.active),
    onSuccess: invalidate,
  });
  const deleteRecurring = useMutation({
    mutationFn: (id: string) => queries.deleteRecurring(id),
    onSuccess: invalidate,
  });

  return { cadence, setCadence, extras, recurring, follow, makeRecurring, toggleRecurring, deleteRecurring };
}
