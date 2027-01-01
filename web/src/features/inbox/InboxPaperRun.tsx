import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PlayCircle } from 'lucide-react';
import { Button, useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { useApiError } from '../../shared/hooks/useApiError';

/**
 * "Run it through a cycle once" on a paper received in a chat (his section 14 and his decision): a NEW
 * paper of the same type on the same cycle, filled from the received one, sent to walk the cycle. The
 * received paper is never reopened, and the new paper is the runner's own to follow.
 */
export function InboxPaperRun({ conversationId, documentId }: { conversationId: string; documentId: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const run = useMutation({
    mutationFn: () => queries.dmRerunPaper(conversationId, documentId),
    onSuccess: () => toast('success', t('inbox.runDone')),
    onError: (e) => toast('error', apiError(e)),
  });
  return (
    <div className="inbox__remark">
      <Button variant="ghost" size="sm" aria-label={t('inbox.runCycle')} disabled={run.isPending}
        onClick={() => run.mutate()}>
        <PlayCircle size={13} /> {t('inbox.runCycle')}
      </Button>
      {run.data && (
        <span className="inbox__archivenote">
          {t('inbox.runNewPaper', { number: run.data.number ?? '' })}{' '}
          <Link className="inbox__doclink" to={`/documents/${run.data.id}`}>{t('inbox.runOpen')}</Link>
        </span>
      )}
    </div>
  );
}
