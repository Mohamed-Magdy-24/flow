import type { FormEventHandler } from 'react';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { FlowMark } from '../../design-system/components';
import { ALL_SITES, useAuth } from '../../shared/auth/AuthContext';

type Auth = ReturnType<typeof useAuth>;

export function SidebarHeader({
  activeSite, setActiveSite, canSeeAllSites, term, setTerm, collapsed, onToggleCollapsed, onSubmit,
}: {
  activeSite: string;
  setActiveSite: Auth['setActiveSite'];
  canSeeAllSites: boolean;
  term: string;
  setTerm: (term: string) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
}) {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  return <>
    <div className="sidebar__brand">
      <FlowMark size={36} className="sidebar__logo" />
      <div className="sidebar__brandtext">
        <select className="sidebar__site" aria-label={t('topbar.factory')} value={activeSite}
          onChange={(event) => setActiveSite(event.target.value)}>
          {canSeeAllSites && <option value={ALL_SITES}>{t('topbar.allFactories')}</option>}
          {(profile?.sites ?? []).map((site) => <option key={site.id} value={site.id}>
            {(i18n.language === 'ar' ? site.nameAr : site.nameEn) || site.code}
          </option>)}
        </select>
      </div>
    </div>
    <form className="sidebar__search" onSubmit={onSubmit} role="search" title={collapsed ? t('nav.search') : undefined}
      onClick={collapsed ? onToggleCollapsed : undefined}>
      <Search size={15} aria-hidden="true" />
      <input value={term} onChange={(event) => setTerm(event.target.value)} placeholder={t('nav.search')}
        aria-label={t('nav.search')} maxLength={100} tabIndex={collapsed ? -1 : undefined} />
      <kbd className="sidebar__kbd">⌘K</kbd>
    </form>
  </>;
}
