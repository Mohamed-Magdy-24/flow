import type { CSSProperties } from 'react';
import { useCountUp } from './useCountUp';
import './Motion.css';

export interface StatItem {
  key: string;
  label: string;
  value: number;
  /** How the number reads once it lands: money, a count, a share. */
  format?: (value: number) => string;
  /** 0-100. Draws the bar and its own percentage label. */
  barPercent?: number;
  caption?: string;
}

export interface StatAvatar {
  name: string;
  hint?: string;
}

interface Props {
  stats: StatItem[];
  avatars?: StatAvatar[];
  avatarLabel?: string;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

function StatCard({ stat, index }: { stat: StatItem; index: number }) {
  const counted = useCountUp(stat.value);
  const shown = stat.format ? stat.format(counted) : Math.round(counted).toLocaleString();
  const bar = typeof stat.barPercent === 'number' ? Math.max(0, Math.min(100, Math.round(stat.barPercent))) : null;
  return (
    <div className="sc__card" style={{ '--i': index } as CSSProperties}>
      <span className="sc__label">{stat.label}</span>
      <strong className="sc__value">{shown}</strong>
      {stat.caption ? <span className="sc__caption">{stat.caption}</span> : null}
      {bar !== null ? (
        <span className="sc__bar">
          <span className="sc__bar-track">
            <span className="sc__bar-fill" style={{ inlineSize: `${bar}%`, '--i': index } as CSSProperties} />
          </span>
          <span className="sc__bar-label">{bar}%</span>
        </span>
      ) : null}
    </div>
  );
}

/** Oversized numerals that count up, bars that fill, and the people behind the numbers. */
export function StatCards({ stats, avatars, avatarLabel }: Props) {
  return (
    <div className="sc">
      <div className="sc__grid">
        {stats.map((stat, i) => (
          <StatCard key={stat.key} stat={stat} index={i} />
        ))}
      </div>
      {avatars && avatars.length > 0 ? (
        <div className="sc__people">
          {avatarLabel ? <span className="sc__people-label">{avatarLabel}</span> : null}
          <ul className="sc__avatars">
            {avatars.map((person, i) => (
              <li key={`${person.name}-${i}`} className="sc__chip" style={{ '--i': i } as CSSProperties} title={person.hint ?? person.name}>
                <span className="sc__chip-initials" aria-hidden="true">{initials(person.name)}</span>
                <span className="sc__chip-name">{person.name}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
