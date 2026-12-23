import { useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AtSign, X } from 'lucide-react';
import './PersonMentionPicker.css';

export interface MentionPerson {
  id: string;
  fullName: string;
}

interface Props {
  label: string;
  people: MentionPerson[];
  /** The chosen person's id, or null when nobody is named yet. */
  value: string | null;
  /** Their name as last known, so a person outside the directory list still shows by name. */
  valueName?: string | null;
  onSelect: (person: MentionPerson | null) => void;
}

/** Names are typed the way they are spoken: case, Arabic letter variants and marks do not matter. */
const fold = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[ً-ٰٟ]/g, '')
    .replace(/[إأآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();

const initials = (value: string): string =>
  value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');

/**
 * Naming a person on a card the way a mention names them: type @ and part of the name, pick from the
 * matches. A plain dropdown of every employee makes the CFO scroll a factory to find one supervisor,
 * and silently pre-picking the first name would put a stage in the wrong hands.
 */
export function PersonMentionPicker({ label, people, value, valueName, onSelect }: Props) {
  const { t } = useTranslation();
  const inputId = useId();
  const listId = `${inputId}-list`;
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement | null>(null);

  const chosen = people.find((p) => p.id === value) ?? (value ? { id: value, fullName: valueName ?? value } : null);
  const open = query !== null;
  const matches = useMemo(() => {
    const needle = fold((query ?? '').replace(/^@+/, ''));
    const ranked = people
      .map((person) => ({ person, folded: fold(person.fullName) }))
      .filter(({ folded }) => needle === '' || folded.includes(needle))
      .sort((a, b) => Number(b.folded.startsWith(needle)) - Number(a.folded.startsWith(needle)) || a.folded.localeCompare(b.folded));
    return ranked.slice(0, 8).map(({ person }) => person);
  }, [people, query]);

  const pick = (person: MentionPerson) => {
    onSelect(person);
    setQuery(null);
  };

  return (
    <div className="mention">
      <label className="field__label" htmlFor={inputId}>
        {label}
      </label>
      <div className="mention__box">
        <AtSign size={14} className="mention__at" aria-hidden="true" />
        <input
          ref={input}
          id={inputId}
          className="field__control mention__input"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && matches[active] ? `${listId}-${matches[active]!.id}` : undefined}
          autoComplete="off"
          placeholder={t('canvas.mentionPlaceholder')}
          value={open ? query : chosen ? `@${chosen.fullName}` : ''}
          onFocus={() => {
            setQuery('');
            setActive(0);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onBlur={() => {
            // A name half-typed is not a choice: the field falls back to whoever is actually named.
            window.setTimeout(() => setQuery(null), 120);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((current) => {
                const next = current + (e.key === 'ArrowDown' ? 1 : -1);
                return matches.length === 0 ? 0 : (next + matches.length) % matches.length;
              });
            } else if (e.key === 'Enter' && open && matches[active]) {
              e.preventDefault();
              pick(matches[active]!);
            } else if (e.key === 'Escape') {
              setQuery(null);
              input.current?.blur();
            }
          }}
        />
        {chosen && !open && (
          <button
            type="button"
            className="mention__clear"
            aria-label={t('canvas.mentionClear', { name: chosen.fullName })}
            onClick={() => onSelect(null)}
          >
            <X size={13} />
          </button>
        )}
      </div>
      {open && (
        <ul className="mention__list" id={listId} role="listbox" aria-label={label}>
          {matches.map((person, index) => (
            <li key={person.id}>
              <button
                type="button"
                id={`${listId}-${person.id}`}
                role="option"
                aria-selected={person.id === value}
                className={`mention__option${index === active ? ' is-active' : ''}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(person)}
              >
                <span className="mention__avatar" aria-hidden="true">
                  {initials(person.fullName)}
                </span>
                <span className="mention__name">@{person.fullName}</span>
              </button>
            </li>
          ))}
          {matches.length === 0 && <li className="mention__none">{t('canvas.mentionNone')}</li>}
        </ul>
      )}
      <span className="field__hint">{t('canvas.mentionHint')}</span>
    </div>
  );
}
