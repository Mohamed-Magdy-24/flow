import { useQuery } from '@tanstack/react-query';
import { Bell, CheckSquare, Factory, FilePlus2, FileText, Files, Home, PieChart as PieIcon, Search } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useNavigate } from 'react-router-dom';
import { Avatar, Badge } from '../design-system/components';
import { useAuth } from '../shared/auth/AuthContext';
import { queries } from '../shared/api/queries';

interface NavEntry {
  to: string;
  label: string;
  icon: ReactNode;
  badge?: number;
}

const ICON = 18;

export function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const { t } = useTranslation();
  const { profile, hasRole, activeSite } = useAuth();
  const navigate = useNavigate();
  const [term, setTerm] = useState('');

  const approver = (profile?.roles ?? []).some((r) => r !== 'standard_user');
  const probe = new URLSearchParams({ page: '1', page_size: '1' });
  const inbox = useQuery({ queryKey: ['inbox-count', activeSite], queryFn: () => queries.inbox(probe, activeSite), enabled: approver, refetchInterval: 60_000 });
  const notes = useQuery({ queryKey: ['notif-count'], queryFn: () => queries.notifications(probe), refetchInterval: 60_000 });

  const desk: NavEntry[] = [
    { to: '/', label: t('nav.home'), icon: <Home size={ICON} /> },
    { to: '/documents', label: t('nav.myDocuments'), icon: <FileText size={ICON} /> },
    { to: '/documents/new', label: t('nav.newDocument'), icon: <FilePlus2 size={ICON} /> },
    ...(approver ? [{ to: '/approvals', label: t('nav.approvals'), icon: <CheckSquare size={ICON} />, badge: inbox.data?.total }] : []),
    ...(approver ? [{ to: '/documents/all', label: t('nav.allDocuments'), icon: <Files size={ICON} /> }] : []),
    ...((profile?.roles ?? []).some((r) => ['finance_manager', 'cfo', 'gm', 'factory_manager', 'dept_manager'].includes(r))
      ? [{ to: '/dashboards', label: t('nav.dashboards'), icon: <PieIcon size={ICON} /> }]
      : []),
  ];
  const support: NavEntry[] = [
    { to: '/notifications', label: t('nav.notifications'), icon: <Bell size={ICON} />, badge: notes.data?.unread },
    ...(hasRole('cfo') ? [{ to: '/settings/factories', label: t('nav.factories'), icon: <Factory size={ICON} /> }] : []),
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
          {i.badge ? <Badge tone="count">{i.badge}</Badge> : null}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <aside className="sidebar" data-open={open}>
      <div className="sidebar__brand">
        <img className="sidebar__logo" src="/favicon.svg" alt="" />
        <div>
          <div className="sidebar__name">{t('app.name')}</div>
          <div className="sidebar__tagline">{profile?.sites.find((s) => s.id === activeSite)?.code ?? ''}</div>
        </div>
      </div>
      <form className="sidebar__search" onSubmit={submit} role="search">
        <Search size={16} aria-hidden="true" />
        <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder={t('nav.search')} aria-label={t('nav.search')} maxLength={100} />
      </form>
      <div className="sidebar__group">{t('nav.desk')}</div>
      {renderGroup(desk)}
      <div className="sidebar__group">{t('nav.support')}</div>
      {renderGroup(support)}
      <div className="sidebar__spacer" />
      {profile && (
        <div className="userbox">
          <Avatar name={profile.fullName} />
          <div>
            <div className="userbox__name">{profile.fullName}</div>
            <div className="userbox__role">{t(`roles.${profile.roles.find((r) => r !== 'standard_user') ?? 'standard_user'}`)}</div>
          </div>
        </div>
      )}
    </aside>
  );
}
