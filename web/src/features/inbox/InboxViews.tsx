import { useFocusTrap } from '../../shared/hooks/useFocusTrap';
import type { useInboxPage } from './useInboxPage';

type InboxState = ReturnType<typeof useInboxPage>;
import { useRef } from 'react';
import { Archive, FileText, Pin, Search, Send, X } from 'lucide-react';
import { InboxPaperPicker } from './InboxPaperPicker';
import { useAuth } from '../../shared/auth/AuthContext';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Avatar, Button, EmptyState, SkeletonRows } from '../../design-system/components';
export function InboxPicker({ state }: { state: InboxState }) {
  const { t } = useTranslation();
  const overlay = useRef<HTMLDivElement>(null);
  useFocusTrap(overlay);
  if (!state.pickerOpen) return null;
  return (
    <div className="inbox__overlay" role="dialog" aria-modal="true" aria-label={t('inbox.new')} ref={overlay}>
      <div className="inbox__picker">
        <div className="inbox__pickerhead">
          <span className="inbox__pickertitle">{t('inbox.new')}</span>
          <button type="button" className="inbox__pickerclose" onClick={() => state.setPickerOpen(false)}
            aria-label={t('common.close')}><X size={16} /></button>
        </div>
        <div className="inbox__search">
          <Search size={15} aria-hidden="true" />
          <input autoFocus value={state.pickerTerm} onChange={(event) => state.setPickerTerm(event.target.value)}
            placeholder={t('inbox.searchPeople')} aria-label={t('inbox.searchPeople')} />
        </div>
        {state.contacts.isLoading ? <SkeletonRows label={t('common.loading')} /> : (
          <ul className="inbox__contacts">
            {(state.contacts.data?.items ?? [])
              .filter((contact) => !state.pickerTerm.trim()
                || contact.full_name.toLowerCase().includes(state.pickerTerm.trim().toLowerCase())
                || contact.email.toLowerCase().includes(state.pickerTerm.trim().toLowerCase()))
              .map((contact) => (
                <li key={contact.id}>
                  <button type="button" className="inbox__row"
                    onClick={() => state.openConv.mutate(contact.id)} disabled={state.openConv.isPending}>
                    <Avatar name={contact.full_name} userId={contact.id} hasPhoto={contact.has_avatar} />
                    <span className="inbox__rowmain">
                      <span className="inbox__name">{contact.full_name}{contact.public_id ? ` · ${contact.public_id}` : ''}</span>
                      <span className="inbox__preview">
                        {contact.roles.filter((role) => role !== 'standard_user')
                          .map((role) => t(`roles.${role}`, { defaultValue: role })).join(' · ')
                          || t('roles.standard_user')}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        )}
      </div>
    </div>
  );
}
export function InboxThreadList({ state }: { state: InboxState }) {
  const { t } = useTranslation();
  return (
    <section className="inbox__list">
      <div className="inbox__search">
        <Search size={15} aria-hidden="true" />
        <input value={state.term} onChange={(event) => state.setTerm(event.target.value)}
          placeholder={t('inbox.search')} aria-label={t('inbox.search')} />
        {/* His section 14: an archived chat is out of the list, not gone. */}
        <button type="button" className="inbox__archivetoggle" aria-pressed={state.showArchived}
          onClick={() => state.setShowArchived(!state.showArchived)}>
          {state.showArchived ? t('inbox.hideArchived') : t('inbox.showArchived')}
        </button>
      </div>
      {state.list.isLoading ? <SkeletonRows label={t('common.loading')} /> :
        state.filtered.length === 0 ? <EmptyState title={t('inbox.empty')} body={t('inbox.emptyHint')} /> : (
          <ul className="inbox__threads">
            {state.filtered.map((conversation) => (
              <li key={conversation.id}>
                <button type="button"
                  className={`inbox__row${conversation.id === state.activeId ? ' is-active' : ''}`}
                  onClick={() => state.setParams(conversation.id === state.activeId ? {} : { c: conversation.id })}>
                  <Avatar name={conversation.peer_name} userId={conversation.peer_id} hasPhoto={conversation.peer_has_avatar} />
                  <span className="inbox__rowmain">
                    <span className="inbox__rowtop">
                      <span className="inbox__name">{conversation.peer_name}
                        {conversation.unread > 0 &&
                          <span className="inbox__dot" aria-label={t('inbox.unread', { count: conversation.unread })} />}
                      </span>
                      <span className="inbox__time">{conversation.last_at ? state.fmtTime(conversation.last_at) : ''}</span>
                    </span>
                    {conversation.document_number && (
                      <span className="inbox__doc"><FileText size={12} aria-hidden="true" /> {conversation.document_number}</span>
                    )}
                    <span className="inbox__preview">{conversation.last_body ?? t('inbox.noMessages')}</span>
                  </span>
                </button>
                <span className="inbox__rowacts">
                  <button type="button" className="inbox__act" aria-pressed={Boolean(conversation.pinned_at)}
                    aria-label={conversation.pinned_at ? t('inbox.unpin', { name: conversation.peer_name }) : t('inbox.pin', { name: conversation.peer_name })}
                    onClick={() => state.arrange.mutate({ id: conversation.id, pinned: !conversation.pinned_at })}>
                    <Pin size={13} aria-hidden="true" />
                  </button>
                  <button type="button" className="inbox__act"
                    aria-label={conversation.archived_at ? t('inbox.unarchive', { name: conversation.peer_name }) : t('inbox.archive', { name: conversation.peer_name })}
                    onClick={() => state.arrange.mutate({ id: conversation.id, archived: !conversation.archived_at })}>
                    <Archive size={13} aria-hidden="true" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
    </section>
  );
}

export function InboxDetail({ state }: { state: InboxState }) {
  const { t } = useTranslation();
  // Sending is for an account the server would accept a message from; without the capability the
  // composer is not offered at all.
  const { can } = useAuth();
  const active = state.active;
  if (!active) return <section className="inbox__detail"><EmptyState title={t('inbox.pick')} /></section>;
  return (
    <section className="inbox__detail">
      <header className="inbox__peer">
        <Avatar name={active.peer_name} userId={active.peer_id} hasPhoto={active.peer_has_avatar} />
        <div className="inbox__peermeta">
          <div className="inbox__peername">{active.peer_name}{active.peer_public_id ? ` · ${active.peer_public_id}` : ''}</div>
          <div className="inbox__peerroles">{active.peer_roles.map((role) => t(`roles.${role}`, { defaultValue: role })).join(' · ')}</div>
        </div>
        {active.document_id && active.document_number &&
          <Link to={`/documents/${active.document_id}`} className="inbox__doclink">
            <FileText size={14} aria-hidden="true" /> {active.document_number}
          </Link>}
      </header>
      <div className="inbox__messages">
        {state.messages.isLoading ? <SkeletonRows label={t('common.loading')} /> :
          (state.messages.data?.items ?? []).map((message) => {
            const own = message.sender_id === state.profile?.id;
            return (
              <div key={message.id} className={`inbox__msg${own ? ' inbox__msg--own' : ''}`}>
                <div className="inbox__bubble">
                  {!own && <div className="inbox__sender">{message.sender_name}</div>}
                  {message.document_id && (
                    <Link to={`/documents/${message.document_id}`} className="inbox__doclink">
                      <FileText size={14} aria-hidden="true" />
                      {message.document_number ?? message.document_summary ?? message.document_id}
                    </Link>
                  )}
                  {message.body && <div className="inbox__body">{message.body}</div>}
                  <div className="inbox__msgtime">{state.fmtTime(message.created_at)}</div>
                </div>
              </div>
            );
          })}
        <div ref={state.bottomRef} />
      </div>
      {state.paperOpen && (
        <InboxPaperPicker onClose={() => state.setPaperOpen(false)}
          onPick={(paperId) => {
            state.setPaperOpen(false);
            const body = state.draft.trim();
            state.send.mutate({ id: active.id, body, documentId: paperId });
            state.setDraft('');
          }} />
      )}
      {can('communication.dm') && <footer className="inbox__composer">
        <textarea value={state.draft} onChange={(event) => state.setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              const body = state.draft.trim();
              if (body && state.activeId) state.send.mutate({ id: state.activeId, body });
            }
          }} placeholder={t('inbox.composer')} rows={1}
          maxLength={4000} aria-label={t('inbox.composer')} />
        <Button variant="secondary" onClick={() => state.setPaperOpen(true)} aria-label={t('inbox.sendPaper')}>
          <FileText size={15} />
        </Button>
        <Button variant="primary" onClick={() => {
          const body = state.draft.trim();
          if (body && state.activeId) state.send.mutate({ id: state.activeId, body });
        }} disabled={!state.draft.trim() || state.send.isPending}
          aria-label={t('inbox.send')}><Send size={15} /></Button>
      </footer>}
    </section>
  );
}
