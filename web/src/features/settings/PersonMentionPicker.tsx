import { useId, useMemo } from 'react';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { MentionCombobox, MentionOptions } from './MentionOptions';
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
  const { state, setter } = useViewModelState<{ query: string | null; active: number }>({ query: null, active: 0 });
  const { query, active } = state;
  const setQuery = setter('query'); const setActive = setter('active');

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
      <MentionCombobox
        inputId={inputId}
        listId={listId}
        query={query}
        active={active}
        displayValue={chosen ? `@${chosen.fullName}` : ''}
        placeholder={t('canvas.mentionPlaceholder')}
        activeDescendantId={open && matches[active] ? `${listId}-${matches[active]!.id}` : undefined}
        clearLabel={chosen && !open ? t('canvas.mentionClear', { name: chosen.fullName }) : undefined}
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
        options={matches.map((person) => ({ id: person.id, label: person.fullName, initials: initials(person.fullName) }))}
        emptyText={t('canvas.mentionNone')}
        onPick={(id) => {
          const person = matches.find((match) => match.id === id);
          if (person) pick(person);
        }}
      />}
      <span className="field__hint">{t('canvas.mentionHint')}</span>
    </div>
  );
}
