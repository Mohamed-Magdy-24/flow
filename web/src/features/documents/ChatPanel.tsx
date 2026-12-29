import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { memo, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Send } from 'lucide-react';
import { Button, Card, EmptyState, SkeletonRows, Textarea, useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import type { ChatMessage } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import { DateText } from '../../shared/DateText';
import { PersonMentionPicker, type MentionPerson } from '../settings/PersonMentionPicker';
import { insertMentionText, removeMentionText } from './chatMentionText';
const POLL_MS = 10_000;
const MAX_LEN = 4000;

export function ChatPanel({ documentId }: { documentId: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const { state, setter } = useViewModelState<{ text: string; mentions: MentionPerson[] }>({ text: '', mentions: [] });
  const { text } = state; const setText = setter('text');
  const bottomRef = useRef<HTMLDivElement>(null);
  const query = useQuery({
    queryKey: ['messages', documentId],
    queryFn: () => queries.messages(documentId),
    refetchInterval: POLL_MS,
  });

  const directory = useQuery({
    queryKey: ['directory'],
    queryFn: () => queries.directory(),
    retry: false,
  });
  const post = useMutation({
    mutationFn: (body: string) => queries.postMessage(documentId, body, state.mentions.map((m) => m.id)),
    onSuccess: async () => {
      setText('');
      setter('mentions')([]);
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
      <ChatComposer
        text={text}
        pending={post.isPending}
        onText={setText}
        onSend={(body) => post.mutate(body)}
        people={(directory.data?.items ?? []).filter((person) => person.id !== profile?.id && !state.mentions.some((m) => m.id === person.id))}
        mentions={state.mentions}
        onMentions={setter('mentions')}
      />
    </Card>
  );
}

function ChatComposer({ text, pending, onText, onSend, people, mentions, onMentions }: {
  text: string; pending: boolean; onText: (text: string) => void; onSend: (body: string) => void;
  people: MentionPerson[]; mentions: MentionPerson[]; onMentions: (mentions: MentionPerson[]) => void;
}) {
  const { t } = useTranslation();
  // Where the cursor last sat in the draft: a mention pick writes
  // `@name` there, as the mobile pick writes it at its `@` word,
  // and removing the chip takes that text back out. A pick that
  // would pass the cap is refused whole, chip and text together.
  const { state, setter } = useViewModelState<{ cursor: number }>({ cursor: 0 });
  const setCursor = setter('cursor');
  const submit = () => { const body = text.trim(); if (body) onSend(body); };
  const pick = (person: MentionPerson) => {
    const edit = insertMentionText(text, state.cursor, person.fullName, MAX_LEN);
    if (!edit) return;
    onText(edit.text);
    setCursor(edit.cursor);
    onMentions([...mentions, person]);
  };
  const remove = (person: MentionPerson) => {
    const others = mentions.filter((m) => m.id !== person.id);
    const edit = removeMentionText(text, person.fullName, state.cursor, others.map((m) => m.fullName));
    onText(edit.text);
    setCursor(edit.cursor);
    onMentions(others);
  };
  return (
    <>
      {mentions.length > 0 && (
        <ul className="chat-mentions">
          {mentions.map((person) => (
            <li key={person.id} className="chat-mentions__chip">
              @{person.fullName}
              <button type="button" aria-label={`${t('chat.mentionLabel')}: ${person.fullName}`} onClick={() => remove(person)}>×</button>
            </li>
          ))}
        </ul>
      )}
      {people.length > 0 && mentions.length < 10 && (
        <PersonMentionPicker
          label={t('chat.mentionLabel')}
          people={people}
          value={null}
          onSelect={(person) => { if (person) pick(person); }}
        />
      )}
    <form className="chat-composer" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <Textarea
        label={t('chat.placeholder')}
        required
        value={text}
        maxLength={MAX_LEN}
        onChange={(e) => { onText(e.target.value); setCursor(e.target.selectionStart ?? e.target.value.length); }}
        onSelect={(e) => setCursor(e.currentTarget.selectionStart ?? 0)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
        }}
      />
      <Button type="submit" loading={pending} disabled={!text.trim()} aria-label={t('chat.send')}>
        <Send size={16} /> {t('chat.send')}
      </Button>
    </form>
    </>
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
        {m.mentions && m.mentions.length > 0 && (
          <p className="chat-message__attachment">{t('chat.mentioned', { names: m.mentions.map((x) => `@${x.name}`).join(' ') })}</p>
        )}
        {m.attachmentName && <p className="chat-message__attachment">{m.attachmentName}</p>}
      </div>
    </li>
  );
});
