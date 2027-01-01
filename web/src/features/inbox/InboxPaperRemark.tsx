import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { MessageSquare } from 'lucide-react';
import { Button, useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';

/**
 * A remark on a paper received in a chat (his section 14: "A document received in chat he can remark
 * on"). The remark goes on the paper's own discussion, where everyone who may open the paper reads it,
 * so it is never a side channel beside the paper.
 */
export function InboxPaperRemark({ documentId }: { documentId: string }) {
  const { t } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const post = useMutation({
    mutationFn: (body: string) => queries.postMessage(documentId, body, []),
    onSuccess: () => {
      setText('');
      setOpen(false);
      toast('success', t('inbox.remarkDone'));
    },
  });
  if (!can('communication.chat')) return null;
  return (
    <div className="inbox__remark">
      <Button variant="ghost" size="sm" aria-expanded={open} aria-label={t('inbox.remark')}
        onClick={() => setOpen((value) => !value)}>
        <MessageSquare size={13} /> {t('inbox.remark')}
      </Button>
      {open && (
        <form className="inbox__remarkform" onSubmit={(event) => {
          event.preventDefault();
          const body = text.trim();
          if (body) post.mutate(body);
        }}>
          <input value={text} onChange={(event) => setText(event.target.value)} maxLength={4000}
            placeholder={t('inbox.remarkPlaceholder')} aria-label={t('inbox.remarkPlaceholder')} autoFocus />
          <Button type="submit" size="sm" disabled={!text.trim() || post.isPending}>{t('inbox.remarkSend')}</Button>
        </form>
      )}
    </div>
  );
}
