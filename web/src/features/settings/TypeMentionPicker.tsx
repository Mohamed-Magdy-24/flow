import { useId, useMemo } from 'react';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { MentionCombobox, MentionOptions } from './MentionOptions';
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
  const { state, setter } = useViewModelState<{ query: string | null; active: number }>({ query: null, active: 0 });
  const { query, active } = state;
  const setQuery = setter('query'); const setActive = setter('active');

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
      <MentionCombobox
        inputId={inputId}
        listId={listId}
        query={query}
        active={active}
        displayValue={chosen ? `@${chosen.name}` : ''}
        placeholder={t('canvas.subflowPlaceholder')}
        activeDescendantId={open && matches[active] ? `${listId}-${matches[active]!.code}` : undefined}
        clearLabel={chosen && !open ? t('canvas.subflowClear', { name: chosen.name }) : undefined}
        optionCount={matches.length}
        onQueryChange={setQuery}
        onActiveChange={setActive}
        onPick={(index) => { if (matches[index]) pick(matches[index]!); }}
        onClear={() => onSelect(null)}
        onClose={() => setQuery(null)}
      />
      {open && <MentionOptions
        listId={listId}
        label={label}
        selectedId={value}
        active={active}
        options={matches.map((type) => ({ id: type.code, label: type.name, initials: type.code.slice(0, 2) }))}
        emptyText={t('canvas.subflowNone')}
        onPick={(code) => {
          const type = matches.find((match) => match.code === code);
          if (type) pick(type);
        }}
      />}
      <span className="field__hint">{t('canvas.subflowMentionHint')}</span>
    </div>
  );
}
