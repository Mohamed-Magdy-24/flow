import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { memo, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Send } from 'lucide-react';
import { Button, Card, EmptyState, SkeletonRows, Textarea, useToast } from '../../design-system/components';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { ChatMessage } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import { DateText } from '../../shared/DateText';
const POLL_MS = 10_000;
const MAX_LEN = 4000;

export function ChatPanel({ documentId }: { documentId: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const [text, setText] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const query = useQuery({
    queryKey: ['messages', documentId],
    queryFn: () => queries.messages(documentId),
    refetchInterval: POLL_MS,
  });

  const post = useMutation({
    mutationFn: (body: string) => api(`/documents/${documentId}/messages`, { method: 'POST', body: { body } }),
    onSuccess: async () => {
      setText('');
      await queryClient.invalidateQueries({ queryKey: ['messages', documentId] });
    },
    onError: (err) => toast('error', apiError(err)),
  });

  const items = query.data?.items ?? [];
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [items.length]);

  if (query.isLoading) return <SkeletonRows label={t('common.loading')} />;

  return (
    <Card>
      <h3 className="card__title">{t('detail.tabs.chat')}</h3>
      {items.length === 0 ? (
        <EmptyState title={t('chat.empty')} />
      ) : (
        <ul className="chat-list">
          {items.map((m) => (
            <Message key={m.id} m={m} mine={m.authorId === profile?.id} />
          ))}
        </ul>
      )}
      <div ref={bottomRef} />
      <ChatComposer text={text} pending={post.isPending} onText={setText} onSend={(body) => post.mutate(body)} />
    </Card>
  );
}

function ChatComposer({ text, pending, onText, onSend }: {
  text: string; pending: boolean; onText: (text: string) => void; onSend: (body: string) => void;
}) {
  const { t } = useTranslation();
  const submit = () => { const body = text.trim(); if (body) onSend(body); };
  return (
    <form className="chat-composer" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <Textarea
        label={t('chat.placeholder')}
        value={text}
        maxLength={MAX_LEN}
        onChange={(e) => onText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
        }}
      />
      <Button type="submit" loading={pending} disabled={!text.trim()} aria-label={t('chat.send')}>
        <Send size={16} /> {t('chat.send')}
      </Button>
    </form>
  );
}

const Message = memo(function Message({ m, mine }: { m: ChatMessage; mine: boolean }) {
  const { t } = useTranslation();
  return (
    <li className={`chat-message${mine ? ' chat-message--mine' : ''}`}>
      <div className="chat-message__bubble">
        <div className="chat-message__meta">
          <span className="chat-message__author">{m.authorName}</span>
          {m.authorPublicId && <span className="chat-message__edited">{m.authorPublicId}</span>}
          <time><DateText value={m.createdAt} withTime /></time>
          {m.editedAt && <span className="chat-message__edited">{t('chat.edited')}</span>}
        </div>
        {m.body && <p className="chat-message__body">{m.body}</p>}
        {m.attachmentName && <p className="chat-message__attachment">{m.attachmentName}</p>}
      </div>
    </li>
  );
});
