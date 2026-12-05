import { Inbox, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import './EmptyState.css';

export function EmptyState({ title, body, action, tone }: { title: string; body?: string; action?: ReactNode; tone?: 'error' }) {
  return (
    <div className={`empty${tone ? ` empty--${tone}` : ''}`} role={tone === 'error' ? 'alert' : undefined}>
      <span className="empty__icon" aria-hidden="true">{tone === 'error' ? <TriangleAlert size={20} /> : <Inbox size={20} />}</span>
      <div className="empty__title">{title}</div>
      {body && <div className="empty__body">{body}</div>}
      {action}
    </div>
  );
}
