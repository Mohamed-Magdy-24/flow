import type { ReactNode } from 'react';
import './Badge.css';

export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'count';

/**
 * His 25.2: a status chip explains itself where it is. The sentence rides the chip as its tooltip on
 * hover and, through data-hint, as a small card on keyboard focus, so a person who never hovers can
 * still read what the word means. A chip without a sentence is the chip it always was.
 */
export function Badge({ tone = 'neutral', children, hint }: { tone?: Tone; children: ReactNode; hint?: string | undefined }) {
  const hintProps = hint ? { title: hint, 'data-hint': hint, tabIndex: 0 } : {};
  return <span className={`badge${tone === 'neutral' ? '' : ` badge--${tone}`}`} {...hintProps}>{children}</span>;
}
