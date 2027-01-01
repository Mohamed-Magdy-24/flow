import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Archive } from 'lucide-react';
import { Button, useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';

/**
 * "Send it to archive" for a paper received in a chat (his section 14). The paper is filed in the
 * archive itself, not copied into the conversation, so there is one record of it. Only a paper the
 * archive accepts (approved or paid) is filed; the server says so when it is not.
 */
export function InboxPaperArchive({ documentId }: { documentId: string }) {
  const { t } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const file = useMutation({
    mutationFn: () => queries.archiveFileNow(documentId),
    onSuccess: (result) => toast('success', result.filed ? t('inbox.archiveFiled') : t('inbox.archiveAlready')),
    onError: (e) => toast('error', apiError(e)),
  });
  if (!can('archive')) return null;
  return (
    <div className="inbox__remark">
      <Button variant="ghost" size="sm" aria-label={t('inbox.sendToArchive')} disabled={file.isPending}
        onClick={() => file.mutate()}>
        <Archive size={13} /> {t('inbox.sendToArchive')}
      </Button>
      {file.data && (
        <span className="inbox__archivenote">
          {file.data.filed ? t('inbox.archiveFiled') : t('inbox.archiveAlready')}{' '}
          <Link className="inbox__doclink" to="/archive">{t('inbox.openArchive')}</Link>
        </span>
      )}
    </div>
  );
}
