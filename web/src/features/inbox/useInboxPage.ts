import { useEffect, useMemo, useRef } from 'react';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
export const formatInboxTime = (iso: string, locale: string) => {
  const date = new Date(iso);
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })
    : date.toLocaleDateString(locale, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
};

export function useInboxPage() {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const activeId = params.get('c');
  const { state: ui, patch, setter } = useViewModelState({
    term: '', pickerOpen: false, pickerTerm: '', draft: '', showArchived: false, paperOpen: false,
  });
  const { term, pickerOpen, pickerTerm, draft, showArchived, paperOpen } = ui;
  const setPaperOpen = setter('paperOpen');
  const setShowArchived = setter('showArchived');
  const setTerm = setter('term');
  const setPickerOpen = setter('pickerOpen');
  const setPickerTerm = setter('pickerTerm');
  const setDraft = setter('draft');
  const bottomRef = useRef<HTMLDivElement>(null);
  const list = useQuery({ queryKey: ['dm-list', showArchived], queryFn: () => queries.dmList(showArchived), refetchInterval: 15_000 });
  const contacts = useQuery({ queryKey: ['dm-contacts'], queryFn: () => queries.dmContacts(), enabled: pickerOpen });
  const openConv = useMutation({
    mutationFn: (userId: string) => queries.dmOpen(userId),
    onSuccess: (result) => {
      patch({ pickerOpen: false, pickerTerm: '' });
      void queryClient.invalidateQueries({ queryKey: ['dm-list'] });
      setParams({ c: result.id });
    },
  });
  const conversations = useMemo(() => list.data?.items ?? [], [list.data]);
  const active = conversations.find((conversation) => conversation.id === activeId) ?? null;
  const messages = useQuery({
    queryKey: ['dm-messages', activeId],
    queryFn: () => queries.dmMessages(activeId!),
    enabled: Boolean(activeId),
    refetchInterval: 5_000,
  });
  const read = useMutation({
    mutationFn: (id: string) => queries.dmRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dm-list'] });
      void queryClient.invalidateQueries({ queryKey: ['dm-count'] });
    },
  });
  // Pin and archive belong to this person's list (his section 14).
  const arrange = useMutation({
    mutationFn: ({ id, pinned, archived }: { id: string; pinned?: boolean; archived?: boolean }) =>
      (archived === undefined ? queries.dmPin(id, pinned!) : queries.dmArchive(id, archived)),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['dm-list'] }); void queryClient.invalidateQueries({ queryKey: ['dm-count'] }); },
  });
  const send = useMutation({
    mutationFn: ({ id, body, documentId }: { id: string; body: string; documentId?: string }) => queries.dmSend(id, body, documentId),
    onSuccess: () => {
      setDraft('');
      void queryClient.invalidateQueries({ queryKey: ['dm-messages', activeId] });
      void queryClient.invalidateQueries({ queryKey: ['dm-list'] });
    },
  });
  useEffect(() => {
    if (active && active.unread > 0) read.mutate(active.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id, active?.unread, messages.data]);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.data?.items.length, activeId]);
  const filtered = conversations.filter((conversation) => {
    if (!term.trim()) return true;
    const query = term.trim().toLowerCase();
    return conversation.peer_name.toLowerCase().includes(query)
      || (conversation.last_body ?? '').toLowerCase().includes(query);
  });
  return {
    t, profile, params, setParams, activeId, term, setTerm, pickerOpen, setPickerOpen,
    pickerTerm, setPickerTerm, draft, setDraft, bottomRef, list, contacts, openConv,
    conversations, active, messages, send, filtered, showArchived, setShowArchived, arrange, paperOpen, setPaperOpen,
    fmtTime: (iso: string) => formatInboxTime(iso, i18n.language),
  };
}
