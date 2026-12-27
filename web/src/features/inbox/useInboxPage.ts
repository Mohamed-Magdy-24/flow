import { useEffect, useMemo, useRef, useState } from 'react';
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
  const [ui, setUi] = useState({ term: '', pickerOpen: false, pickerTerm: '', draft: '' });
  const patch = (part: Partial<typeof ui>) => setUi((prev) => ({ ...prev, ...part }));
  const { term, pickerOpen, pickerTerm, draft } = ui;
  const setTerm = (term: string) => patch({ term });
  const setPickerOpen = (pickerOpen: boolean) => patch({ pickerOpen });
  const setPickerTerm = (pickerTerm: string) => patch({ pickerTerm });
  const setDraft = (draft: string) => patch({ draft });
  const bottomRef = useRef<HTMLDivElement>(null);
  const list = useQuery({ queryKey: ['dm-list'], queryFn: () => queries.dmList(), refetchInterval: 15_000 });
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
  const send = useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) => queries.dmSend(id, body),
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
    conversations, active, messages, send, filtered,
    fmtTime: (iso: string) => formatInboxTime(iso, i18n.language),
  };
}
