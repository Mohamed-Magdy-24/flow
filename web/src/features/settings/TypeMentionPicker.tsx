import { useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AtSign, X } from 'lucide-react';
import './PersonMentionPicker.css';

export interface MentionType {
  code: string;
  name: string;
}

interface Props {
  label: string;
  types: MentionType[];
  /** The invoked paper type's code, or null when none is named yet. */
  value: string | null;
  onSelect: (type: MentionType | null) => void;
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

/**
 * Naming the paper type a subflow stage invokes, the way a mention names a person: type @ and
 * part of the name (or the code), pick from the matches. The stage invokes a whole cycle, so
 * the choice is made by the paper's name, never by scrolling every type the company has.
 */
export function TypeMentionPicker({ label, types, value, onSelect }: Props) {
  const { t } = useTranslation();
  const inputId = useId();
  const listId = `${inputId}-list`;
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement | null>(null);

  const chosen = types.find((ty) => ty.code === value) ?? (value ? { code: value, name: value } : null);
  const open = query !== null;
  const matches = useMemo(() => {
    const needle = fold((query ?? '').replace(/^@+/, ''));
    const ranked = types
      .map((type) => ({ type, folded: fold(`${type.name} ${type.code}`) }))
      .filter(({ folded }) => needle === '' || folded.includes(needle))
      .sort((a, b) => Number(b.folded.startsWith(needle)) - Number(a.folded.startsWith(needle)) || a.folded.localeCompare(b.folded));
    return ranked.slice(0, 8).map(({ type }) => type);
  }, [types, query]);

  const pick = (type: MentionType) => {
    onSelect(type);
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
          aria-activedescendant={open && matches[active] ? `${listId}-${matches[active]!.code}` : undefined}
          autoComplete="off"
          placeholder={t('canvas.subflowPlaceholder')}
          value={open ? query : chosen ? `@${chosen.name}` : ''}
          onFocus={() => {
            setQuery('');
            setActive(0);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onBlur={() => {
            // A name half-typed is not a choice: the field falls back to the type actually named.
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
            aria-label={t('canvas.subflowClear', { name: chosen.name })}
            onClick={() => onSelect(null)}
          >
            <X size={13} />
          </button>
        )}
      </div>
      {open && (
        <ul className="mention__list" id={listId} role="listbox" aria-label={label}>
          {matches.map((type, index) => (
            <li key={type.code}>
              <button
                type="button"
                id={`${listId}-${type.code}`}
                role="option"
                aria-selected={type.code === value}
                className={`mention__option${index === active ? ' is-active' : ''}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(type)}
              >
                <span className="mention__avatar" aria-hidden="true">
                  {type.code.slice(0, 2)}
                </span>
                <span className="mention__name">@{type.name}</span>
              </button>
            </li>
          ))}
          {matches.length === 0 && <li className="mention__none">{t('canvas.subflowNone')}</li>}
        </ul>
      )}
      <span className="field__hint">{t('canvas.subflowMentionHint')}</span>
    </div>
  );
}
