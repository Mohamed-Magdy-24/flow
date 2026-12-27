import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { api } from '../../shared/api/client';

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
  const toast = useToast();
  const queryClient = useQueryClient();
  const [cadence, setCadence] = useState<string>('monthly');
  const extras = useQuery({
    queryKey: ['paper-extras', documentId],
    queryFn: () => api<PaperExtras>(`/documents/${documentId}/extras`),
  });
  const recurring = useQuery({
    queryKey: ['recurring-papers'],
    queryFn: () => api<{ items: RecurringPaper[] }>('/recurring-papers'),
  });
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['paper-extras', documentId] });
    void queryClient.invalidateQueries({ queryKey: ['recurring-papers'] });
  };
  const follow = useMutation({
    mutationFn: (on: boolean) => api(`/documents/${documentId}/follow`, { method: on ? 'POST' : 'DELETE', body: {} }),
    onSuccess: invalidate,
    onError: () => toast('error', t('detail.extras.failed')),
  });
  const makeRecurring = useMutation({
    mutationFn: () => api(`/documents/${documentId}/recurring`, { method: 'POST', body: { cadence } }),
    onSuccess: () => { invalidate(); toast('success', t('detail.extras.recurringMade')); },
    onError: () => toast('error', t('detail.extras.failed')),
  });
  const toggleRecurring = useMutation({
    mutationFn: (rule: RecurringPaper) => api(`/recurring-papers/${rule.id}`, { method: 'PATCH', body: { active: !rule.active } }),
    onSuccess: invalidate,
  });
  const deleteRecurring = useMutation({
    mutationFn: (id: string) => api(`/recurring-papers/${id}`, { method: 'DELETE', body: {} }),
    onSuccess: invalidate,
  });

  return { cadence, setCadence, extras, recurring, follow, makeRecurring, toggleRecurring, deleteRecurring };
}
