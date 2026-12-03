import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Search, Send, UserPlus, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Avatar, Button, EmptyState, SkeletonRows } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import './InboxPage.css';

/** Direct messages, master-detail like the reference Reviews layout (f012). */
export function InboxPage() {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const activeId = params.get('c');
  const [term, setTerm] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTerm, setPickerTerm] = useState('');
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const locale = i18n.language;

  const list = useQuery({ queryKey: ['dm-list'], queryFn: () => queries.dmList(), refetchInterval: 15_000 });
  const contacts = useQuery({ queryKey: ['dm-contacts'], queryFn: () => queries.dmContacts(), enabled: pickerOpen });
  const openConv = useMutation({
    mutationFn: (userId: string) => queries.dmOpen(userId),
    onSuccess: (r) => {
      setPickerOpen(false);
      setPickerTerm('');
      void qc.invalidateQueries({ queryKey: ['dm-list'] });
      setParams({ c: r.id });
    },
  });
  const conversations = useMemo(() => list.data?.items ?? [], [list.data]);
  const active = conversations.find((c) => c.id === activeId) ?? null;

  const messages = useQuery({
    queryKey: ['dm-messages', activeId],
    queryFn: () => queries.dmMessages(activeId!),
    enabled: Boolean(activeId),
    refetchInterval: 5_000,
  });

  const read = useMutation({
    mutationFn: (id: string) => queries.dmRead(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['dm-list'] });
      void qc.invalidateQueries({ queryKey: ['dm-count'] });
    },
  });

  const send = useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) => queries.dmSend(id, body),
    onSuccess: () => {
      setDraft('');
      void qc.invalidateQueries({ queryKey: ['dm-messages', activeId] });
      void qc.invalidateQueries({ queryKey: ['dm-list'] });
    },
  });

  // Mark the open conversation read once messages arrive or unread exists.
  useEffect(() => {
    if (active && active.unread > 0) read.mutate(active.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id, active?.unread, messages.data]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.data?.items.length, activeId]);

  const filtered = conversations.filter((c) => {
    if (!term.trim()) return true;
    const q = term.trim().toLowerCase();
    return c.peer_name.toLowerCase().includes(q) || (c.last_body ?? '').toLowerCase().includes(q);
  });

  const fmtTime = (iso: string) => {
    const dt = new Date(iso);
    const today = new Date();
    const sameDay = dt.toDateString() === today.toDateString();
    return sameDay
      ? dt.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })
      : dt.toLocaleDateString(locale, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  };

  const submit = () => {
    const body = draft.trim();
    if (!body || !activeId) return;
    send.mutate({ id: activeId, body });
  };

  const onComposerKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <>
      <PageHeader
        title={t('inbox.title')}
        subtitle={t('inbox.subtitle')}
        actions={
          <Button variant="primary" onClick={() => setPickerOpen(true)}>
            <UserPlus size={15} />
            {t('inbox.new')}
          </Button>
        }
      />
      {pickerOpen ? (
        <div className="inbox__overlay" role="dialog" aria-modal="true" aria-label={t('inbox.new')}>
          <div className="inbox__picker">
            <div className="inbox__pickerhead">
              <span className="inbox__pickertitle">{t('inbox.new')}</span>
              <button type="button" className="inbox__pickerclose" onClick={() => setPickerOpen(false)} aria-label={t('common.close')}>
                <X size={16} />
              </button>
            </div>
            <div className="inbox__search">
              <Search size={15} aria-hidden="true" />
              <input autoFocus value={pickerTerm} onChange={(e) => setPickerTerm(e.target.value)} placeholder={t('inbox.searchPeople')} aria-label={t('inbox.searchPeople')} />
            </div>
            {contacts.isLoading ? (
              <SkeletonRows label={t('common.loading')} />
            ) : (
              <ul className="inbox__contacts">
                {(contacts.data?.items ?? [])
                  .filter((c) => !pickerTerm.trim() || c.full_name.toLowerCase().includes(pickerTerm.trim().toLowerCase()) || c.email.toLowerCase().includes(pickerTerm.trim().toLowerCase()))
                  .map((c) => (
                    <li key={c.id}>
                      <button type="button" className="inbox__row" onClick={() => openConv.mutate(c.id)} disabled={openConv.isPending}>
                        <Avatar name={c.full_name} userId={c.id} hasPhoto={c.has_avatar} />
                        <span className="inbox__rowmain">
                          <span className="inbox__name">{c.full_name}{c.public_id ? ` · ${c.public_id}` : ''}</span>
                          <span className="inbox__preview">{c.roles.filter((r) => r !== 'standard_user').map((r) => t(`roles.${r}`, { defaultValue: r })).join(' · ') || t('roles.standard_user')}</span>
                        </span>
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
      <div className="inbox">
        <section className="inbox__list">
          <div className="inbox__search">
            <Search size={15} aria-hidden="true" />
            <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder={t('inbox.search')} aria-label={t('inbox.search')} />
          </div>
          {list.isLoading ? (
            <SkeletonRows label={t('common.loading')} />
          ) : filtered.length === 0 ? (
            <EmptyState title={t('inbox.empty')} body={t('inbox.emptyHint')} />
          ) : (
            <ul className="inbox__threads">
              {filtered.map((c) => (
                <li key={c.id}>
                  <button type="button" className={`inbox__row${c.id === activeId ? ' is-active' : ''}`} onClick={() => setParams(c.id === activeId ? {} : { c: c.id })}>
                    <Avatar name={c.peer_name} userId={c.peer_id} hasPhoto={c.peer_has_avatar} />
                    <span className="inbox__rowmain">
                      <span className="inbox__rowtop">
                        <span className="inbox__name">
                          {c.peer_name}
                          {c.unread > 0 ? <span className="inbox__dot" aria-label={t('inbox.unread', { count: c.unread })} /> : null}
                        </span>
                        <span className="inbox__time">{c.last_at ? fmtTime(c.last_at) : ''}</span>
                      </span>
                      {c.document_number ? (
                        <span className="inbox__doc">
                          <FileText size={12} aria-hidden="true" /> {c.document_number}
                        </span>
                      ) : null}
                      <span className="inbox__preview">{c.last_body ?? t('inbox.noMessages')}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="inbox__detail">
          {!active ? (
            <EmptyState title={t('inbox.pick')} />
          ) : (
            <>
              <header className="inbox__peer">
                <Avatar name={active.peer_name} userId={active.peer_id} hasPhoto={active.peer_has_avatar} />
                <div className="inbox__peermeta">
                  <div className="inbox__peername">{active.peer_name}{active.peer_public_id ? ` · ${active.peer_public_id}` : ''}</div>
                  <div className="inbox__peerroles">{active.peer_roles.map((r) => t(`roles.${r}`, { defaultValue: r })).join(' · ')}</div>
                </div>
                {active.document_id && active.document_number ? (
                  <Link to={`/documents/${active.document_id}`} className="inbox__doclink">
                    <FileText size={14} aria-hidden="true" /> {active.document_number}
                  </Link>
                ) : null}
              </header>
              <div className="inbox__messages">
                {messages.isLoading ? (
                  <SkeletonRows label={t('common.loading')} />
                ) : (
                  (messages.data?.items ?? []).map((m) => {
                    const own = m.sender_id === profile?.id;
                    return (
                      <div key={m.id} className={`inbox__msg${own ? ' inbox__msg--own' : ''}`}>
                        <div className="inbox__bubble">
                          {!own ? <div className="inbox__sender">{m.sender_name}</div> : null}
                          <div className="inbox__body">{m.body}</div>
                          <div className="inbox__msgtime">{fmtTime(m.created_at)}</div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>
              <footer className="inbox__composer">
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={onComposerKey}
                  placeholder={t('inbox.composer')}
                  rows={1}
                  maxLength={4000}
                  aria-label={t('inbox.composer')}
                />
                <Button variant="primary" onClick={submit} disabled={!draft.trim() || send.isPending} aria-label={t('inbox.send')}>
                  <Send size={15} />
                </Button>
              </footer>
            </>
          )}
        </section>
      </div>
    </>
  );
}
