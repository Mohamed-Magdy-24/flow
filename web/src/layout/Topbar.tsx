import { Bell, LogOut, Menu, Moon, Plus, Sun } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge, Button, IconButton } from '../design-system/components';
import { applyLanguage, type Language } from '../i18n';
import { ALL_SITES, useAuth } from '../shared/auth/AuthContext';
import { queries } from '../shared/api/queries';
import { useTheme } from '../shared/theme/ThemeProvider';
import { api } from '../shared/api/client';

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { t, i18n } = useTranslation();
  const { profile, signOut, activeSite, setActiveSite, canSeeAllSites } = useAuth();
  const { theme, toggle } = useTheme();
  const notes = useQuery({ queryKey: ['notif-count'], queryFn: () => queries.notifications(new URLSearchParams({ page: '1', page_size: '1' })) });
  const nextLang: Language = i18n.language === 'ar' ? 'en' : 'ar';

  const switchLanguage = () => {
    applyLanguage(nextLang);
    void api('/me', { method: 'PATCH', body: { locale: nextLang } }).catch(() => undefined);
  };

  return (
    <header className="topbar">
      <IconButton className="topbar__menu" label={t('nav.collapse')} variant="ghost" onClick={onMenu}>
        <Menu size={18} />
      </IconButton>
      <div className="topbar__title" />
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
      <Button variant="ghost" size="sm" onClick={switchLanguage} aria-label={t('topbar.language')}>
        {nextLang === 'ar' ? 'العربية' : 'English'}
      </Button>
      <IconButton label={t('topbar.theme')} onClick={toggle}>
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </IconButton>
      <Link to="/notifications" className="bell btn btn--secondary btn--icon" aria-label={t('topbar.notifications')}>
        <Bell size={18} />
        {notes.data?.unread ? (
          <span className="bell__count">
            <Badge tone="danger">{notes.data.unread}</Badge>
          </span>
        ) : null}
      </Link>
      <Link to="/documents/new" className="btn btn--primary">
        <Plus size={16} />
        {t('nav.newDocument')}
      </Link>
      <IconButton label={t('topbar.signOut')} variant="ghost" onClick={() => void signOut()}>
        <LogOut size={18} />
      </IconButton>
    </header>
  );
}
