import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { useApiError } from '../../shared/hooks/useApiError';
import type { DelegationForm } from './DelegationsPageParts';

/**
 * The four things a person does on the delegations screen: ask for one, create one, answer one (the
 * delegate's acceptance is what puts it in force), and cancel one. Kept out of the page so the page
 * stays a description of the screen.
 */
export function useDelegationWrites(input: {
  askNote: string; form: DelegationForm;
  setAsking: (open: boolean) => void; setAskNote: (note: string) => void;
  setCreating: (open: boolean) => void; setForm: (form: DelegationForm) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const done = async () => {
    toast('success', t('settings.saved'));
    await queryClient.invalidateQueries({ queryKey: ['delegations'] });
  };
  const ask = useMutation({
    mutationFn: () => queries.requestDelegation(input.askNote.trim()),
    onSuccess: () => { input.setAsking(false); input.setAskNote(''); toast('success', t('granular.requested')); },
    onError: (error) => toast('error', apiError(error)),
  });
  const create = useMutation({
    mutationFn: () => queries.createDelegation({
      delegateId: input.form.delegateId,
      startsAt: new Date(input.form.startsAt).toISOString(),
      endsAt: new Date(input.form.endsAt).toISOString(),
      ...(input.form.delegatorId ? { delegatorId: input.form.delegatorId } : {}),
    }),
    onSuccess: async () => {
      input.setCreating(false);
      input.setForm({ delegatorId: '', delegateId: '', startsAt: '', endsAt: '' });
      await done();
    },
    onError: (error) => toast('error', apiError(error)),
  });
  const answer = useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) =>
      (accept ? queries.acceptDelegation(id) : queries.declineDelegation(id)),
    onSuccess: done,
    onError: (error) => toast('error', apiError(error)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => queries.deleteDelegation(id),
    onSuccess: done,
    onError: (error) => toast('error', apiError(error)),
  });
  return { ask, create, answer, remove };
}
