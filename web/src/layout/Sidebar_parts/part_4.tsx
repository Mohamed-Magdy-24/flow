import { ChevronDown, FilePlus2, Plug } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import { queries } from '../../shared/api/queries';
import type { NavEntry } from './part_0';
import { ICON } from './part_1';

type NavModule = Awaited<ReturnType<typeof queries.navModules>>['items'][number];

export function SidebarNavigation({
  collapsed, pending, creatable, navModules, navOpen, setNavOpen, onToggleCollapsed, onNavigate,
  work, insight, administration, accountLevel,
}: {
  collapsed: boolean;
  pending: boolean;
  creatable: number;
  navModules: NavModule[];
  navOpen: boolean;
  setNavOpen: (open: boolean | ((current: boolean) => boolean)) => void;
  onToggleCollapsed: () => void;
  onNavigate: () => void;
  work: NavEntry[];
  insight: NavEntry[];
  administration: NavEntry[];
  accountLevel: NavEntry[];
}) {
  const { t, i18n } = useTranslation();
  const renderGroup = (items: NavEntry[]) => <nav className="nav">{items.map((item) => <NavLink key={item.to} to={item.to} end
    className="nav__item" onClick={onNavigate} title={collapsed ? item.label : undefined}>
    {item.icon}<span className="nav__label">{item.label}</span>{item.badge ? <span className="nav__count">{item.badge}</span> : null}
  </NavLink>)}</nav>;

  return <>
    <div className="sidebar__group">{t('nav.groupWork')}</div>
    {renderGroup(work)}
    {navModules.length > 0 && <nav className="nav">
      <button type="button" className="nav__item" aria-expanded={navOpen}
        title={collapsed ? t('nav.navision') : undefined}
        onClick={() => (collapsed ? onToggleCollapsed() : setNavOpen((value) => !value))}>
        <Plug size={ICON} /><span className="nav__label">{t('nav.navision')}</span><ChevronDown size={14} aria-hidden="true" />
      </button>
      {navOpen && !collapsed && navModules.map((module) => <NavLink key={`${module.integrationId}:${module.sourceId}`}
        to={`/navision/${module.integrationId}/${module.sourceId}`} className="nav__item" onClick={onNavigate}>
        <span className="nav__label">{module.name} · {module.entitySet}
          {module.siteId ? ` · ${(i18n.language === 'ar' ? module.siteNameAr : module.siteNameEn) ?? ''}` : ''}
        </span>
      </NavLink>)}
    </nav>}
    {insight.length > 0 && <div className="sidebar__group">{t('nav.groupInsight')}</div>}
    {renderGroup(insight)}
    {administration.length > 0 && <div className="sidebar__group">{t('nav.groupAdministration')}</div>}
    {renderGroup(administration)}
    <div className="sidebar__group">{t('nav.groupAccount')}</div>
    {renderGroup(accountLevel)}
    {!pending && creatable > 0 && <NavLink to="/documents/new" className="nav__item nav__item--cta"
      onClick={onNavigate} title={collapsed ? t('nav.newDocument') : undefined}>
      <FilePlus2 size={ICON} /><span className="nav__label">{t('nav.newDocument')}</span>
    </NavLink>}
  </>;
}
