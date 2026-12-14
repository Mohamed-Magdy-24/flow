import { useQuery } from '@tanstack/react-query';
import { Archive, ArrowLeftRight, Bell, Workflow, Network, CheckSquare, ChevronsLeft, Factory, FilePlus2, FileText, Files, Home, Mail, PieChart as PieIcon, Radar, Search, ShieldCheck, UserCog, FileCog, Users, Plug } from 'lucide-react';import { useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useNavigate } from 'react-router-dom';
import { Avatar } from '../design-system/components';
import { ALL_SITES, useAuth } from '../shared/auth/AuthContext';
import { queries } from '../shared/api/queries';

interface NavEntry {
  to: string;
  label: string;
  icon: ReactNode;
  badge?: number;
}

const ICON = 18;

export function Sidebar({ open, onNavigate, onSignOut }: { open: boolean; onNavigate: () => void; onSignOut: () => void }) {
  const { t, i18n } = useTranslation();
  const { profile, can, activeSite, setActiveSite, canSeeAllSites } = useAuth();
  const navigate = useNavigate();
  const [term, setTerm] = useState('');

  const pending = (profile?.sites.length ?? 0) === 0 && !can('allSites');
  const creatable = useQuery({ queryKey: ['types'], queryFn: queries.types, enabled: !pending });
  const approver = (profile?.roles ?? []).some((r) => r !== 'standard_user');
  const probe = new URLSearchParams({ page: '1', page_size: '1' });
  const inbox = useQuery({ queryKey: ['inbox-count', activeSite], queryFn: () => queries.inbox(probe, activeSite), enabled: approver });
  const notes = useQuery({ queryKey: ['notif-count'], queryFn: () => queries.notifications(probe) });
  const dms = useQuery({ queryKey: ['dm-count'], queryFn: () => queries.dmList(), enabled: can('communication.dm') });
  const accessReqs = useQuery({ queryKey: ['access-requests'], queryFn: queries.accessRequests, enabled: can('manageAccess') || can('manageUserRoles') });
  const mine = useQuery({
    queryKey: ['mine-count', activeSite],
    queryFn: () => queries.documents(new URLSearchParams({ scope: 'mine', page: '1', page_size: '1' }), activeSite),
  });

  // Three groups, in the order a person works: the papers in front of them, the numbers, and the
  // installation itself behind one door.
  const work: NavEntry[] = [
    { to: '/', label: t('nav.home'), icon: <Home size={ICON} /> },
    ...(approver && !pending && can('visibility.pipeline') ? [{ to: '/approvals', label: t('nav.approvals'), icon: <CheckSquare size={ICON} />, badge: inbox.data?.total }] : []),
    ...(pending ? [] : [{ to: '/documents', label: t('nav.myDocuments'), icon: <FileText size={ICON} />, badge: mine.data?.total }]),
    ...(approver && !pending ? [{ to: '/documents/all', label: t('nav.allDocuments'), icon: <Files size={ICON} /> }] : []),
    ...(can('tracking') ? [{ to: '/tracking', label: t('nav.tracking'), icon: <Radar size={ICON} /> }] : []),
    ...(can('archive') ? [{ to: '/archive', label: t('nav.archive'), icon: <Archive size={ICON} /> }] : []),
    ...(can('communication.dm') ? [{ to: '/inbox', label: t('nav.inbox'), icon: <Mail size={ICON} />, badge: dms.data?.unreadTotal }] : []),
  ];
  const insight: NavEntry[] = [
    ...(can('dashboards') && can('reports.view.summary') ? [{ to: '/dashboards', label: t('nav.dashboards'), icon: <PieIcon size={ICON} /> }] : []),
    ...(can('budgets') ? [{ to: '/budgets', label: t('nav.budgets'), icon: <PieIcon size={ICON} /> }] : []),
    ...(can('monitoring') ? [{ to: '/monitoring', label: t('nav.monitoring'), icon: <Users size={ICON} /> }] : []),
  ];
  const canAdminister =
    can('manageSites') || can('manageUserRoles') || can('manageDocuments') || can('manageAccess') ||
    can('admin.integrations') || can('configTransfer') || can('viewAudit') || can('security.ownAudit') ||
    can('manageDelegations') || can('delegations.selfRequest') || can('users.suspend') ||
    can('users.resetPassword') || can('security.sessions');
  const administration: NavEntry[] = canAdminister ? [{ to: '/settings', label: t('nav.administration'), icon: <ShieldCheck size={ICON} /> }] : [];
  const accountLevel: NavEntry[] = [
    ...(can('communication.dm') ? [{ to: '/inbox', label: t('nav.inbox'), icon: <Mail size={ICON} />, badge: dms.data?.unreadTotal }] : []),
    { to: '/notifications', label: t('nav.notifications'), icon: <Bell size={ICON} />, badge: notes.data?.unread },
    { to: '/settings/notifications', label: t('nav.notificationPrefs'), icon: <Bell size={ICON} /> },
    { to: '/settings/account', label: t('nav.account'), icon: <UserCog size={ICON} /> },
    ...(can('manageAccess') ? [{ to: '/settings/access', label: t('nav.access'), icon: <ShieldCheck size={ICON} /> }] : []),
    ...(can('manageAccess') ? [{ to: '/settings/paper-permissions', label: t('nav.paperPermissions'), icon: <ShieldCheck size={ICON} /> }] : []),
    ...(can('admin.integrations') ? [{ to: '/settings/integrations', label: t('nav.integrations'), icon: <Plug size={ICON} /> }] : []),
    ...(can('manageAccess') || can('manageUserRoles') ? [{ to: '/settings/access-requests', label: t('nav.accessRequests'), icon: <ShieldCheck size={ICON} />, badge: accessReqs.data?.pending }] : []),
    ...(can('manageDocuments') ? [{ to: '/settings/document-types', label: t('nav.docTypes'), icon: <FileCog size={ICON} /> }] : []),
    ...(can('manageDocuments') ? [{ to: '/settings/cycles', label: t('nav.cycles'), icon: <Workflow size={ICON} /> }] : []),
    ...(can('manageDocuments') ? [{ to: '/settings/automation', label: t('nav.automation'), icon: <Network size={ICON} /> }] : []),
    ...(can('configTransfer') ? [{ to: '/settings/configuration', label: t('nav.configTransfer'), icon: <ArrowLeftRight size={ICON} /> }] : []),    ...(can('manageSites') ? [{ to: '/settings/factories', label: t('nav.factories'), icon: <Factory size={ICON} /> }] : []),
    ...(can('manageUserRoles') || can('users.suspend') || can('users.resetPassword') || can('security.sessions') ? [{ to: '/settings/users', label: t('nav.users'), icon: <Factory size={ICON} /> }] : []),
    ...(can('manageDelegations') || can('delegations.selfRequest') ? [{ to: '/settings/delegations', label: t('nav.delegations'), icon: <Factory size={ICON} /> }] : []),
    ...(can('security.ownAudit') ? [{ to: '/settings/my-activity', label: t('nav.myActivity'), icon: <ShieldCheck size={ICON} /> }] : []),
    ...(can('viewAudit') ? [{ to: '/settings/audit', label: t('nav.audit'), icon: <Factory size={ICON} /> }] : []),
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
          {/* The factory a person is in, and the switch for it, in the one place they look first. */}
          <select
            className="sidebar__site"
            aria-label={t('topbar.factory')}
            value={activeSite}
            onChange={(e) => setActiveSite(e.target.value)}
          >
            {canSeeAllSites && <option value={ALL_SITES}>{t('topbar.allFactories')}</option>}
            {(profile?.sites ?? []).map((s) => (
              <option key={s.id} value={s.id}>{(i18n.language === 'ar' ? s.nameAr : s.nameEn) || s.code}</option>
            ))}
          </select>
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
      <div className="sidebar__group">{t('nav.groupWork')}</div>
      {renderGroup(work)}
      {insight.length > 0 && <div className="sidebar__group">{t('nav.groupInsight')}</div>}
      {renderGroup(insight)}
      {administration.length > 0 && <div className="sidebar__group">{t('nav.groupAdministration')}</div>}
      {renderGroup(administration)}
      <div className="sidebar__group">{t('nav.groupAccount')}</div>
      {renderGroup(accountLevel)}
      {!pending && (creatable.data?.items.length ?? 1) > 0 && (
        <NavLink to="/documents/new" className="nav__item nav__item--cta" onClick={onNavigate}>
          <FilePlus2 size={ICON} />
          <span className="nav__label">{t('nav.newDocument')}</span>
        </NavLink>
      )}
      <div className="sidebar__spacer" />
      {profile && (
        <div className="userbox">
          <span className="userbox__avatar">
            <Avatar name={profile.fullName} userId={profile.id} hasPhoto={profile.hasAvatar} />
            <span className="userbox__online" aria-hidden="true" />
          </span>
          <div className="userbox__meta">
            <div className="userbox__name">{profile.fullName}</div>
            <div className="userbox__role">{profile.roles.length === 0 ? t('access.pending') : t(`roles.${profile.roles.find((r) => r !== 'standard_user') ?? 'standard_user'}`)}</div>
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
