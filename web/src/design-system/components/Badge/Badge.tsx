import type { ReactNode } from 'react';
import './Badge.css';

export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'count';

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`badge${tone === 'neutral' ? '' : ` badge--${tone}`}`}>{children}</span>;
}
