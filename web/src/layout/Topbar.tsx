import { Bell, Menu, Plus } from 'lucide-react';
import { useViewModelState } from '../shared/hooks/useViewModelState';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { TimeText } from '../shared/DateText';
import { Link, useLocation } from 'react-router-dom';
import { IconButton } from '../design-system/components';
import type { Language } from '../i18n';
import { ALL_SITES, useAuth } from '../shared/auth/AuthContext';
import { queries } from '../shared/api/queries';
import { PollingGeneration } from '../shared/polling';
import { GlobalSearchPalette } from './GlobalSearchPalette';

/** How often the clock in the top bar refreshes. */
const CLOCK_REFRESH_MS = 30_000;

const CRUMB_KEYS: [RegExp, string][] = [
  [/^\/$/, 'home'],
  [/^\/approvals/, 'approvals'],
  [/^\/inbox/, 'inbox'],
  [/^\/documents\/new/, 'newDocument'],
  [/^\/documents\/all/, 'allDocuments'],
  [/^\/documents/, 'myDocuments'],
  [/^\/dashboards/, 'dashboards'],
  [/^\/tracking/, 'tracking'],
  [/^\/archive/, 'archive'],
  [/^\/portal/, 'portal'],
  [/^\/notifications/, 'notifications'],
  [/^\/settings\/guide/, 'guide'],
  [/^\/settings\/locations/, 'factories'],
  [/^\/settings\/factories/, 'factories'],
  [/^\/settings\/account/, 'account'],
  [/^\/settings\/access/, 'access'],
  [/^\/settings\/rules/, 'rules'],
  [/^\/settings\/document-types/, 'docTypes'],
  [/^\/settings/, 'administration'],
];

function useClock(locale: string) {
  const { state, setter } = useViewModelState(() => ({ now: new Date() }));
  const { now } = state; const setNow = setter('now');
  useEffect(() => {
    const gen=new PollingGeneration(); const g=gen.next(); const id=setInterval(()=>{if(gen.isCurrent(g)) setNow(new Date());},CLOCK_REFRESH_MS);
    return () => {gen.invalidate(); clearInterval(id);};
  }, [setNow]);
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(now);
  return { at: now.toISOString(), weekday };
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { t, i18n } = useTranslation();
  const { profile, activeSite, setActiveSite, canSeeAllSites, can, setLanguage } = useAuth();
  const { pathname } = useLocation();
  const notes = useQuery({ queryKey: ['notif-count'], queryFn: () => queries.notifications(new URLSearchParams({ page: '1', page_size: '1' })) });
  const creatable = useQuery({ queryKey: ['types'], queryFn: queries.types });
  const canCreate = can('documents.create') && (creatable.data?.items.length ?? 1) > 0 && ((profile?.sites.length ?? 0) > 0 || canSeeAllSites);
  const nextLang: Language = i18n.language === 'ar' ? 'en' : 'ar';
  const clock = useClock(i18n.language === 'ar' ? 'ar-EG' : 'en-GB');
  const crumb = CRUMB_KEYS.find(([re]) => re.test(pathname))?.[1] ?? 'home';
  // The location a person is working in has to be readable without opening anything: its name, in their
  // language, and the words "All locations" when the scope spans them.

  const switchLanguage = () => setLanguage(nextLang);

  return (
    <header className="topbar">
      <IconButton className="topbar__menu" label={t('nav.collapse')} variant="ghost" onClick={onMenu}>
        <Menu size={18} />
      </IconButton>
      <nav className="topbar__crumbs" aria-label="breadcrumbs">
        <span className="topbar__sep">›</span>
        <span className="topbar__crumb topbar__crumb--current">{t(`nav.${crumb}`)}</span>
      </nav>
      <div className="topbar__spacer" />
      <GlobalSearchPalette />
      {profile && (canSeeAllSites || profile.sites.length > 1) && (
        <select className="topbar__select" aria-label={t('topbar.factory')} value={activeSite} onChange={(e) => setActiveSite(e.target.value)}>
          <option value={ALL_SITES}>{t('topbar.allFactories')}</option>
          {profile.sites.map((s) => (
            <option key={s.id} value={s.id}>
              {i18n.language === 'ar' ? s.nameAr : s.nameEn}
            </option>
          ))}
        </select>
      )}
      <span className="topbar__status">
        <span className="topbar__dot" aria-hidden="true" />
        <TimeText value={clock.at} />
        <span className="topbar__sep">·</span>
        {clock.weekday}
      </span>
      <button type="button" className="topbar__lang" onClick={switchLanguage} aria-label={t('topbar.language')}>
        {nextLang === 'ar' ? 'العربية' : 'English'}
      </button>
      <Link
        to="/notifications"
        className="topbar__bell"
        aria-label={notes.data?.unread ? t('topbar.notificationsUnread', { count: notes.data.unread }) : t('topbar.notifications')}
      >
        <Bell size={17} aria-hidden="true" />
        {notes.data?.unread ? (
          // Keyed by the count: a new arrival remounts the badge and it
          // pops once, restrained; the number itself is the meaning.
          <span key={notes.data.unread} className="topbar__bellcount" aria-hidden="true">
            {notes.data.unread}
          </span>
        ) : null}
      </Link>
      {canCreate && (
        <Link to="/documents/new" className="topbar__new">
          <Plus size={16} />
          {t('nav.new')}
        </Link>
      )}
    </header>
  );
}
