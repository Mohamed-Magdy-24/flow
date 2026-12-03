import type { ReactNode } from 'react';
import './EmptyState.css';

export function EmptyState({ title, body, action, tone }: { title: string; body?: string; action?: ReactNode; tone?: 'error' }) {
  return (
    <div className={`empty${tone ? ` empty--${tone}` : ''}`} role={tone === 'error' ? 'alert' : undefined}>
      <div className="empty__title">{title}</div>
      {body && <div className="empty__body">{body}</div>}
      {action}
    </div>
  );
}
