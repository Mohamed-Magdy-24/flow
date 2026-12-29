import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';

import { useTranslation } from 'react-i18next';

import { Button, Dialog, Input, useToast } from '../../../design-system/components';

import { queries } from '../../../shared/api/queries';

import { useApiError } from '../../../shared/hooks/useApiError';

export function RuleDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const policy = useQuery({ queryKey: ['archive-policy'], queryFn: () => queries.archivePolicy() });
  const { state, setter } = useViewModelState({ typed: null as string | null });
  const { typed } = state; const setTyped = setter('typed');
  const value = typed ?? String(policy.data?.autoArchiveDays ?? '');
  const days = Number(value);
  const valid = value.trim() !== '' && Number.isInteger(days) && days >= 0 && days <= 3650;

  const save = useMutation({
    mutationFn: () => queries.archivePolicySet(days),
    onSuccess: async () => {
      toast('success', t('archive.ruleSaved'));
      await queryClient.invalidateQueries({ queryKey: ['archive-policy'] });
      onClose();
    },
    onError: (e) => toast('error', apiError(e)),
  });

  return (
    <Dialog
      title={t('archive.ruleTitle')}
      onClose={onClose}
      actions={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button disabled={!valid || policy.isLoading} loading={save.isPending} onClick={() => save.mutate()}>{t('common.save')}</Button>
        </>
      }
    >
      <Input label={t('archive.ruleLabel')} required type="number" min={0} max={3650} step={1} value={value} hint={t('archive.ruleHint')} onChange={(e) => setTyped(e.target.value)} />
    </Dialog>
  );
}
