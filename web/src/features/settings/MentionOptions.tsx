import { useRef } from 'react';
import { AtSign, X } from 'lucide-react';

interface MentionOption {
  id: string;
  label: string;
  initials: string;
}
interface Props {
  listId: string;
  label: string;
  selectedId: string | null;
  active: number;
  options: MentionOption[];
  emptyText: string;
  onPick: (id: string) => void;
}

export function MentionCombobox({ inputId, listId, query, active, displayValue, placeholder, activeDescendantId, clearLabel, optionCount, onQueryChange, onActiveChange, onPick, onClear, onClose }: {
  inputId: string;
  listId: string;
  query: string | null;
  active: number;
  displayValue: string;
  placeholder: string;
  activeDescendantId?: string;
  clearLabel?: string;
  optionCount: number;
  onQueryChange: (value: string | null) => void;
  onActiveChange: (value: number | ((current: number) => number)) => void;
  onPick: (index: number) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const open = query !== null;
  return (
    <div className="mention__box">
      <AtSign size={14} className="mention__at" aria-hidden="true" />
      <input
        ref={inputRef}
        id={inputId}
        className="field__control mention__input"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={activeDescendantId}
        autoComplete="off"
        placeholder={placeholder}
        value={open ? query : displayValue}
        onFocus={() => { onQueryChange(''); onActiveChange(0); }}
        onChange={(event) => { onQueryChange(event.target.value); onActiveChange(0); }}
        onBlur={() => window.setTimeout(onClose, 120)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            onActiveChange((current) => optionCount === 0 ? 0 : (current + (event.key === 'ArrowDown' ? 1 : -1) + optionCount) % optionCount);
          } else if (event.key === 'Enter' && open && active >= 0 && active < optionCount) {
            event.preventDefault();
            onPick(active);
          } else if (event.key === 'Escape') {
            onClose();
            inputRef.current?.blur();
          }
        }}
      />
      {clearLabel && !open && <button type="button" className="mention__clear" aria-label={clearLabel} onClick={onClear}><X size={13} /></button>}
    </div>
  );
}

export function MentionOptions({ listId, label, selectedId, active, options, emptyText, onPick }: Props) {
  return (
    <ul className="mention__list" id={listId} role="listbox" aria-label={label}>
      {options.map((option, index) => (
        <li key={option.id}>
          <button
            type="button"
            id={`${listId}-${option.id}`}
            role="option"
            aria-selected={option.id === selectedId}
            className={`mention__option${index === active ? ' is-active' : ''}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onPick(option.id)}
          >
            <span className="mention__avatar" aria-hidden="true">{option.initials}</span>
            <span className="mention__name">@{option.label}</span>
          </button>
        </li>
      ))}
      {options.length === 0 && <li className="mention__none">{emptyText}</li>}
    </ul>
  );
}
