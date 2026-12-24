import { useQuery } from '@tanstack/react-query';
import { Archive, ArrowLeftRight, Bell, BookOpen, CheckSquare, ChevronDown, ChevronsLeft, FilePlus2, FileText, Files, Home, Mail, PieChart as PieIcon, Landmark, PenLine, Plug, Radar, Search, ShieldCheck, SlidersHorizontal, UserCog, UserRound, Users } from 'lucide-react';import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useNavigate } from 'react-router-dom';
import { Avatar, FlowMark } from '../design-system/components';
import { ALL_SITES, useAuth } from '../shared/auth/AuthContext';
import { queries } from '../shared/api/queries';
import { useScrollIndicator } from '../shared/hooks/useScrollIndicator';

interface NavEntry {
  to: string;
  label: string;
  icon: ReactNode;
  badge?: number;
}

const ICON = 18;

export function Sidebar({
  open,
  collapsed,
  onToggleCollapsed,
  onNavigate,
  onSignOut,
}: {
  open: boolean;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onNavigate: () => void;
  onSignOut: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { profile, can, activeSite, setActiveSite, canSeeAllSites } = useAuth();
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const [navOpen, setNavOpen] = useState(false);
  // The rail scrolls on its own when the window is short; the bar it draws says so even before the
  // pointer is over it.
  const rail = useRef<HTMLElement>(null);
  const railBar = useScrollIndicator(rail);

  const pending = (profile?.sites.length ?? 0) === 0 && !can('allSites');
  // The Navision modules this person may open, through their own NAV sign-in or a shared link.
  const navModules = useQuery({
    queryKey: ['nav-modules'],
    queryFn: queries.navModules,
    enabled: !pending && (can('integrations.ownAccount') || can('admin.integrations') || can('archive')),
  });
  const creatable = useQuery({ queryKey: ['types'], queryFn: queries.types, enabled: !pending });
  // The same authority the route asks: may this person approve. No role list on the screen.
  const approver = can('documents.approve');
  const probe = new URLSearchParams({ page: '1', page_size: '1' });
  const inbox = useQuery({ queryKey: ['inbox-count', activeSite], queryFn: () => queries.inbox(probe, activeSite), enabled: approver });
  const notes = useQuery({ queryKey: ['notif-count'], queryFn: () => queries.notifications(probe) });
  const dms = useQuery({ queryKey: ['dm-count'], queryFn: () => queries.dmList(), enabled: can('communication.dm') });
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
    ...(can('etaInvoice') && !pending ? [{ to: '/portal', label: t('nav.portal'), icon: <Landmark size={ICON} /> }] : []),
    ...(can('communication.dm') ? [{ to: '/inbox', label: t('nav.inbox'), icon: <Mail size={ICON} />, badge: dms.data?.unreadTotal }] : []),
  ];
  const insight: NavEntry[] = [
    ...(can('dashboards') && can('reports.view.summary') ? [{ to: '/dashboards', label: t('nav.dashboards'), icon: <PieIcon size={ICON} /> }] : []),
    // The budget screen is also the way into the dashboards for a role that has them but no budget rights.
    ...(can('budgets') || can('dashboards') ? [{ to: '/budgets', label: t('nav.budgets'), icon: <PieIcon size={ICON} /> }] : []),
    ...(can('monitoring') ? [{ to: '/monitoring', label: t('nav.monitoring'), icon: <Users size={ICON} /> }] : []),
  ];
  const canAdminister =
    can('manageSites') || can('manageUserRoles') || can('manageDocuments') || can('manageAccess') ||
    can('admin.integrations') || can('integrations.ownAccount') || can('configTransfer') || can('viewAudit') || can('security.ownAudit') ||
    can('manageDelegations') || can('delegations.selfRequest') || can('users.suspend') ||
    can('users.resetPassword') || can('security.sessions') || can('security.resetTwoFactor');
  // The same capabilities the route itself checks, so the entry only appears for someone who can use
  // the screen behind it.
  const canSeeUsers = can('manageUserRoles') || can('users.suspend') || can('users.resetPassword') || can('security.sessions') || can('security.resetTwoFactor');
  const administration: NavEntry[] = canAdminister
    ? [
        { to: '/settings', label: t('nav.administration'), icon: <ShieldCheck size={ICON} /> },
        ...(canSeeUsers ? [{ to: '/settings/users', label: t('nav.users'), icon: <UserRound size={ICON} /> }] : []),
      ]
    : [];
  // Only the person's own account lives outside the three groups; everything administrative is
  // behind the one door above. The Guide is everyone's: its contents follow the role.
  const accountLevel: NavEntry[] = [
    { to: '/notifications', label: t('nav.notifications'), icon: <Bell size={ICON} />, badge: notes.data?.unread },
    { to: '/settings/notifications', label: t('nav.notificationPrefs'), icon: <SlidersHorizontal size={ICON} /> },
    // Only there once a connection can actually be used: the screen it opens has nothing to show
    // before that, and a person who may connect gets the invitation on the page itself.
    ...(can('admin.integrations') || can('integrations.ownAccount') || (profile?.integrations?.usable ?? 0) > 0
      ? [{ to: '/settings/integrations', label: t('nav.integrations'), icon: <Plug size={ICON} /> }]
      : []),
    { to: '/settings/signatures', label: t('nav.signatures'), icon: <PenLine size={ICON} /> },
    { to: '/settings/guide', label: t('nav.guide'), icon: <BookOpen size={ICON} /> },
    { to: '/settings/account', label: t('nav.account'), icon: <UserCog size={ICON} /> },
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
        <NavLink key={i.to} to={i.to} end className="nav__item" onClick={onNavigate} title={collapsed ? i.label : undefined}>
          {i.icon}
          <span className="nav__label">{i.label}</span>
          {i.badge ? <span className="nav__count">{i.badge}</span> : null}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <aside className="sidebar" data-open={open} data-collapsed={collapsed} ref={rail}>
      <div className="sidebar__brand">
        <FlowMark size={36} className="sidebar__logo" />
        <div className="sidebar__brandtext">
          {/* The location a person is in, and the switch for it, in the one place they look first. */}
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
      </div>
      <form
        className="sidebar__search"
        onSubmit={submit}
        role="search"
        title={collapsed ? t('nav.search') : undefined}
        onClick={collapsed ? onToggleCollapsed : undefined}
      >
        <Search size={15} aria-hidden="true" />
        <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder={t('nav.search')} aria-label={t('nav.search')} maxLength={100} tabIndex={collapsed ? -1 : undefined} />
        <kbd className="sidebar__kbd">⌘K</kbd>
      </form>
      <div className="sidebar__group">{t('nav.groupWork')}</div>
      {renderGroup(work)}
      {(navModules.data?.items.length ?? 0) > 0 && (
        <nav className="nav">
          <button
            type="button"
            className="nav__item"
            aria-expanded={navOpen}
            title={collapsed ? t('nav.navision') : undefined}
            onClick={() => (collapsed ? onToggleCollapsed() : setNavOpen((v) => !v))}
          >
            <Plug size={ICON} />
            <span className="nav__label">{t('nav.navision')}</span>
            <ChevronDown size={14} aria-hidden="true" />
          </button>
          {navOpen &&
            !collapsed &&
            navModules.data!.items.map((m) => (
              <NavLink
                key={`${m.integrationId}:${m.sourceId}`}
                to={`/navision/${m.integrationId}/${m.sourceId}`}
                className="nav__item"
                onClick={onNavigate}
              >
                <span className="nav__label">
                  {m.name} · {m.entitySet}
                  {m.siteId ? ` · ${(i18n.language === 'ar' ? m.siteNameAr : m.siteNameEn) ?? ''}` : ''}
                </span>
              </NavLink>
            ))}
        </nav>
      )}
      {insight.length > 0 && <div className="sidebar__group">{t('nav.groupInsight')}</div>}
      {renderGroup(insight)}
      {administration.length > 0 && <div className="sidebar__group">{t('nav.groupAdministration')}</div>}
      {renderGroup(administration)}
      <div className="sidebar__group">{t('nav.groupAccount')}</div>
      {renderGroup(accountLevel)}
      {!pending && (creatable.data?.items.length ?? 1) > 0 && (
        <NavLink to="/documents/new" className="nav__item nav__item--cta" onClick={onNavigate} title={collapsed ? t('nav.newDocument') : undefined}>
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
      <button
        type="button"
        className="sidebar__collapse"
        onClick={onToggleCollapsed}
        aria-expanded={!collapsed}
        aria-label={collapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')}
        title={collapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')}
      >
        <span className="sidebar__collapse-icon" aria-hidden="true">
          <ChevronsLeft size={16} />
        </span>
        <span className="sidebar__collapse-label">{collapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')}</span>
      </button>
      {railBar.visible && (
        <span
          className="sidebar__bar"
          style={{ top: railBar.top, left: railBar.left, height: railBar.height }}
          aria-hidden="true"
        />
      )}
    </aside>
  );
}
