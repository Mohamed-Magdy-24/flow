import { useQuery } from '@tanstack/react-query';
import { ArrowLeftRight, Bell, CheckSquare, ChevronsLeft, Factory, FilePlus2, FileText, Files, Home, Mail, PieChart as PieIcon, Search } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useNavigate } from 'react-router-dom';
import { Avatar } from '../design-system/components';
import { useAuth } from '../shared/auth/AuthContext';
import { queries } from '../shared/api/queries';

interface NavEntry {
  to: string;
  label: string;
  icon: ReactNode;
  badge?: number;
}

const ICON = 18;

export function Sidebar({ open, onNavigate, onSignOut }: { open: boolean; onNavigate: () => void; onSignOut: () => void }) {
  const { t } = useTranslation();
  const { profile, hasRole, activeSite } = useAuth();
  const navigate = useNavigate();
  const [term, setTerm] = useState('');

  const approver = (profile?.roles ?? []).some((r) => r !== 'standard_user');
  const probe = new URLSearchParams({ page: '1', page_size: '1' });
  const inbox = useQuery({ queryKey: ['inbox-count', activeSite], queryFn: () => queries.inbox(probe, activeSite), enabled: approver, refetchInterval: 60_000 });
  const notes = useQuery({ queryKey: ['notif-count'], queryFn: () => queries.notifications(probe), refetchInterval: 60_000 });
  const dms = useQuery({ queryKey: ['dm-count'], queryFn: () => queries.dmList(), refetchInterval: 30_000 });
  const mine = useQuery({
    queryKey: ['mine-count', activeSite],
    queryFn: () => queries.documents(new URLSearchParams({ scope: 'mine', page: '1', page_size: '1' }), activeSite),
    refetchInterval: 60_000,
  });

  const desk: NavEntry[] = [
    { to: '/', label: t('nav.home'), icon: <Home size={ICON} /> },
    ...(approver ? [{ to: '/approvals', label: t('nav.approvals'), icon: <CheckSquare size={ICON} />, badge: inbox.data?.total }] : []),
    { to: '/documents', label: t('nav.myDocuments'), icon: <FileText size={ICON} />, badge: mine.data?.total },
    ...(approver ? [{ to: '/documents/all', label: t('nav.allDocuments'), icon: <Files size={ICON} /> }] : []),
    ...((profile?.roles ?? []).some((r) => ['finance_manager', 'cfo', 'gm', 'factory_manager', 'dept_manager'].includes(r))
      ? [{ to: '/dashboards', label: t('nav.dashboards'), icon: <PieIcon size={ICON} /> }]
      : []),
  ];
  const support: NavEntry[] = [
    { to: '/inbox', label: t('nav.inbox'), icon: <Mail size={ICON} />, badge: dms.data?.unreadTotal },
    { to: '/notifications', label: t('nav.notifications'), icon: <Bell size={ICON} />, badge: notes.data?.unread },
    { to: '/settings/notifications', label: t('nav.notificationPrefs'), icon: <Bell size={ICON} /> },
    ...(hasRole('cfo')
      ? [
          { to: '/settings/factories', label: t('nav.factories'), icon: <Factory size={ICON} /> },
          { to: '/settings/users', label: t('nav.users'), icon: <Factory size={ICON} /> },
          { to: '/settings/delegations', label: t('nav.delegations'), icon: <Factory size={ICON} /> },
        ]
      : []),
    ...(hasRole('cfo') || hasRole('gm') ? [{ to: '/settings/audit', label: t('nav.audit'), icon: <Factory size={ICON} /> }] : []),
  ];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = term.trim();
    if (!q) return;
    onNavigate();
    navigate(`/documents/all?q=${encodeURIComponent(q)}`);
  };

  const renderGroup = (items: NavEntry[]) => (
    <nav className="nav">
      {items.map((i) => (
        <NavLink key={i.to} to={i.to} end className="nav__item" onClick={onNavigate}>
          {i.icon}
          <span className="nav__label">{i.label}</span>
          {i.badge ? <span className="nav__count">{i.badge}</span> : null}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <aside className="sidebar" data-open={open}>
      <div className="sidebar__brand">
        <img className="sidebar__logo" src="/favicon.svg" alt="" />
        <div className="sidebar__brandtext">
          <div className="sidebar__name">{t('app.name')}</div>
          <div className="sidebar__tagline">{t('app.deskTagline', { site: profile?.sites.find((s) => s.id === activeSite)?.code ?? '' })}</div>
        </div>
        <button type="button" className="sidebar__collapse" aria-label={t('nav.collapse')}>
          <ChevronsLeft size={15} />
        </button>
      </div>
      <form className="sidebar__search" onSubmit={submit} role="search">
        <Search size={15} aria-hidden="true" />
        <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder={t('nav.search')} aria-label={t('nav.search')} maxLength={100} />
        <kbd className="sidebar__kbd">⌘K</kbd>
      </form>
      <div className="sidebar__group">{t('nav.desk')}</div>
      {renderGroup(desk)}
      <div className="sidebar__group">{t('nav.support')}</div>
      {renderGroup(support)}
      <NavLink to="/documents/new" className="nav__item nav__item--cta" onClick={onNavigate}>
        <FilePlus2 size={ICON} />
        <span className="nav__label">{t('nav.newDocument')}</span>
      </NavLink>
      <div className="sidebar__spacer" />
      {profile && (
        <div className="userbox">
          <span className="userbox__avatar">
            <Avatar name={profile.fullName} />
            <span className="userbox__online" aria-hidden="true" />
          </span>
          <div className="userbox__meta">
            <div className="userbox__name">{profile.fullName}</div>
            <div className="userbox__role">{t(`roles.${profile.roles.find((r) => r !== 'standard_user') ?? 'standard_user'}`)}</div>
          </div>
          <button type="button" className="userbox__switch" aria-label={t('topbar.signOut')} title={t('topbar.signOut')} onClick={onSignOut}>
            <ArrowLeftRight size={15} />
          </button>
        </div>
      )}
      <footer className="sidebar__foot">
        <div className="sidebar__copy">{t('app.copyright')}</div>
        <div className="sidebar__note">{t('app.note')}</div>
      </footer>
    </aside>
  );
}
