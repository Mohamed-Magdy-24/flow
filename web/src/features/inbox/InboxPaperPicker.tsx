import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { FileText, Search } from 'lucide-react';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useDebouncedCallback } from '../../shared/hooks/useDebouncedCallback';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';

/**
 * Naming a paper in a chat, the way he described it: type part of the number or the summary and pick
 * it. The search is the same one the top bar uses, so a person can only send a paper they could open,
 * and the server checks that again before the message is written.
 */
export function InboxPaperPicker({ onPick, onClose }: { onPick: (id: string) => void; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const { activeSite } = useAuth();
  const { state, setter } = useViewModelState({ term: '', query: '' });
  const debounce = useDebouncedCallback((value: string) => setter('query')(value.trim()), 250);
  const results = useQuery({
    queryKey: ['dm-paper-search', state.query, activeSite],
    queryFn: () => queries.globalSearch(state.query, activeSite),
    enabled: state.query.length >= 2,
  });
  const items = results.data?.items ?? [];
  return (
    <div className="inbox__paperpicker" role="dialog" aria-label={t('inbox.sendPaper')}>
      <div className="inbox__search">
        <Search size={15} aria-hidden="true" />
        <input autoFocus value={state.term} aria-label={t('inbox.searchPaper')}
          placeholder={t('inbox.searchPaper')}
          onChange={(event) => { setter('term')(event.target.value); debounce(event.target.value); }} />
        <button type="button" className="inbox__archivetoggle" onClick={onClose}>{t('common.close')}</button>
      </div>
      <ul className="inbox__papers">
        {items.map((item) => (
          <li key={item.id}>
            <button type="button" className="inbox__row" onClick={() => onPick(item.id)}>
              <FileText size={14} aria-hidden="true" />
              <span className="inbox__rowmain">
                <span className="inbox__name">{item.summary}</span>
                <span className="inbox__preview">
                  {item.number ?? ''} · {i18n.language === 'ar' ? item.typeNameAr : item.typeNameEn} · {item.siteCode}
                </span>
              </span>
            </button>
          </li>
        ))}
        {state.query.length >= 2 && !results.isLoading && items.length === 0 && (
          <li className="inbox__preview">{t('topbar.searchEmpty')}</li>
        )}
      </ul>
    </div>
  );
}
