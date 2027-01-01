import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { useViewModelState } from '../shared/hooks/useViewModelState';
import { useDebouncedCallback } from '../shared/hooks/useDebouncedCallback';
import { useAuth } from '../shared/auth/AuthContext';
import { queries } from '../shared/api/queries';
import { appLocale, formatAmount } from '../shared/format';
import type { GlobalSearchItem } from '../shared/api/types';
import './GlobalSearchPalette.css';

interface PaletteState {
  open: boolean;
  text: string;
  query: string;
  active: number;
}

/**
 * Global instant search (#28): Ctrl/Cmd+K or the top-bar button opens one box
 * over number, summary, amount, person and attachment. Typing is debounced
 * 250ms; the server scopes results to papers this account may open.
 *
 * His section 7: it used to expand over the whole screen behind a shadow. It is
 * now a small bar docked at the side of the screen, the same search icon, and you
 * type inside it; the results hang under the bar, and nothing is dimmed behind.
 */
export function GlobalSearchPalette() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { activeSite } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const { state, setter } = useViewModelState<PaletteState>({ open: false, text: '', query: '', active: 0 });
  const { open, text, query, active } = state;
  const setOpen = setter('open');
  const setText = setter('text');
  const setQuery = setter('query');
  const setActive = setter('active');
  const debounce = useDebouncedCallback((value: string) => {
    setQuery(value.trim());
    setActive(0);
  }, 250);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      }
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [setOpen]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const results = useQuery({
    queryKey: ['global-search', query, activeSite],
    queryFn: () => queries.globalSearch(query, activeSite),
    enabled: open && query.length >= 2,
  });
  const items = results.data?.items ?? [];

  const choose = (id: string) => {
    setOpen(false);
    setText('');
    setQuery('');
    navigate(`/documents/${id}`);
  };

  return (
    <>
      <button type="button" className="topbar__search" aria-label={t('topbar.search')} onClick={() => setOpen(true)}>
        <Search size={16} />
        <span className="topbar__searchLabel">{t('topbar.search')}</span>
      </button>
      {open && (
        <GlobalSearchDialog
          text={text}
          query={query}
          items={items}
          active={active}
          loading={results.isLoading}
          inputRef={inputRef}
          onText={(value) => { setText(value); debounce(value); }}
          onActive={setActive}
          onChoose={choose}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function GlobalSearchResults({ items, active, loading, onHover, onChoose }: {
  items: GlobalSearchItem[];
  active: number;
  loading: boolean;
  onHover: (index: number) => void;
  onChoose: (id: string) => void;
}) {
  const { t, i18n } = useTranslation();
  return (
            <div className="gsearch__results" role="listbox" aria-label={t('topbar.search')}>
              {loading && <p className="gsearch__note">{t('topbar.searching')}</p>}
              {!loading && items.length === 0 && <p className="gsearch__note">{t('topbar.searchEmpty')}</p>}
              {items.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  className="gsearch__item"
                  data-active={index === active}
                  onMouseEnter={() => onHover(index)}
                  onClick={() => onChoose(item.id)}
                >
                  <span className="gsearch__main">
                    <span className="gsearch__summary">{item.summary}</span>
                    <span className="gsearch__meta">
                      {item.number ?? ''} · {i18n.language === 'ar' ? item.typeNameAr : item.typeNameEn} · {item.siteCode}
                      {item.creatorName ? ` · ${item.creatorName}` : ''}
                      {item.attachmentName ? ` · ${item.attachmentName}` : ''}
                    </span>
                  </span>
                  <span className="gsearch__side">
                    {item.amount !== undefined && item.amount !== null && (
                      <span className="gsearch__amount">{formatAmount(item.amount, item.currency, appLocale(i18n.language))}</span>
                    )}
                    <span className="gsearch__matched">
                      {item.matchedOn.map((match) => t(`topbar.searchMatched.${match}`)).join(' · ')}
                    </span>
                  </span>
                </button>
              ))}
    </div>
  );
}

function GlobalSearchDialog({ text, query, items, active, loading, inputRef, onText, onActive, onChoose, onClose }: {
  text: string;
  query: string;
  items: GlobalSearchItem[];
  active: number;
  loading: boolean;
  inputRef: React.Ref<HTMLInputElement>;
  onText: (value: string) => void;
  onActive: (index: number) => void;
  onChoose: (id: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
  <div className="gsearch gsearch--docked" role="search" aria-label={t('topbar.search')}>
      <label className="gsearch__box">
        <Search size={17} aria-hidden="true" />
        <input
          ref={inputRef}
          value={text}
          placeholder={t('topbar.searchHint')}
          aria-label={t('topbar.search')}
          onChange={(event) => onText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              onActive(Math.min(active + 1, Math.max(items.length - 1, 0)));
            }
            if (event.key === 'ArrowUp') {
              event.preventDefault();
              onActive(Math.max(active - 1, 0));
            }
            if (event.key === 'Enter' && items[active]) onChoose(items[active].id);
          }}
        />
        <button type="button" className="gsearch__close" aria-label={t('topbar.searchClose')} onClick={onClose}>
          <X size={16} aria-hidden="true" />
        </button>
      </label>
      {query.length >= 2 && (
        <GlobalSearchResults
          items={items}
          active={active}
          loading={loading}
          onHover={onActive}
          onChoose={onChoose}
        />
      )}
  </div>
  );
}
