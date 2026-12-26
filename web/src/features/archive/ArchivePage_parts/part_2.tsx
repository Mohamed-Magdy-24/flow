import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Link2, Paperclip, Plus, Trash2, Unlink, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Card, Dialog, EmptyState, Input, Pager, Select, SkeletonRows, Table, Textarea, useToast, type Column } from '../../../design-system/components';
import { FactoryScope } from '../../../layout/FactoryScope';
import { DateField } from '../../../shared/DateField';
import { PageHeader } from '../../../layout/PageHeader';
import { downloadFile } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import type { ArchiveItem } from '../../../shared/api/types';
import { ALL_SITES, useAuth } from '../../../shared/auth/AuthContext';
import { DateFieldValue, DateText } from '../../../shared/DateText';
import { useApiError } from '../../../shared/hooks/useApiError';
import { NavisionArchive } from '.././NavisionArchive';
import '.././ArchivePage.css';
import { useDebouncedCallback } from '../../../shared/hooks/useDebouncedCallback';

export function RuleDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const policy = useQuery({ queryKey: ['archive-policy'], queryFn: () => queries.archivePolicy() });
  const [typed, setTyped] = useState<string | null>(null);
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
      <Input label={t('archive.ruleLabel')} type="number" min={0} max={3650} step={1} value={value} hint={t('archive.ruleHint')} onChange={(e) => setTyped(e.target.value)} />
    </Dialog>
  );
}
