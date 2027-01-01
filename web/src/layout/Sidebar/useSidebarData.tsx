import { useQuery } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Archive, Bell, BookOpen, CheckSquare, FileText, Files, Home, Landmark, Mail, PenLine, PieChart as PieIcon, Plug, Radar, ShieldCheck, SlidersHorizontal, UserRound, Users } from 'lucide-react';
import { useAuth } from '../../shared/auth/AuthContext';
import { queries } from '../../shared/api/queries';
import { usePendingChangesCount } from '../../features/settings/usePendingChanges';
import type { NavEntry } from './NavEntry';
import { ICON } from './Icon';

type Auth = ReturnType<typeof useAuth>;
type Can = Auth['can'];
type Profile = Auth['profile'];

export function useSidebarData() {
  const { profile, can, activeSite, setActiveSite, canSeeAllSites } = useAuth();
  const pending = (profile?.sites.length ?? 0) === 0 && !can('allSites');
  const requests = useSidebarQueries(pending, can, activeSite);
  const pendingChanges = usePendingChangesCount();
  const entries = createSidebarEntries({ ...requests.badges, pendingChanges }, pending, profile, can, requests.t);
  return {
    profile, can, activeSite, setActiveSite, canSeeAllSites, pending,
    navModules: requests.navModules, creatable: requests.creatable,
    ...entries,
  };
}

function useSidebarQueries(pending: boolean, can: Can, activeSite: string) {
  const { t } = useTranslation();
  const probe = new URLSearchParams({ page: '1', page_size: '1' });
  const navModules = useQuery({
    queryKey: ['nav-modules'], queryFn: queries.navModules,
    enabled: !pending && (can('integrations.ownAccount') || can('admin.integrations') || can('archive')),
  });
  const creatable = useQuery({ queryKey: ['types'], queryFn: queries.types, enabled: !pending });
  const approver = can('documents.approve');
  const inbox = useQuery({ queryKey: ['inbox-count', activeSite], queryFn: () => queries.inbox(probe, activeSite), enabled: approver });
  const notes = useQuery({ queryKey: ['notif-count'], queryFn: () => queries.notifications(probe) });
  const dms = useQuery({ queryKey: ['dm-count'], queryFn: () => queries.dmList(), enabled: can('communication.dm') });
  const mine = useQuery({
    queryKey: ['mine-count', activeSite],
    queryFn: () => queries.documents(new URLSearchParams({ scope: 'mine', page: '1', page_size: '1' }), activeSite),
  });
  return {
    t, navModules: navModules.data?.items ?? [], creatable: creatable.data?.items.length ?? 1,
    badges: { inbox: inbox.data?.total, notes: notes.data?.unread, dms: dms.data?.unreadTotal, mine: mine.data?.total },
  };
}

function createSidebarEntries(
  badges: { inbox?: number; notes?: number; dms?: number; mine?: number; pendingChanges?: number },
  pending: boolean,
  profile: Profile,
  can: Can,
  t: TFunction,
) {
  const approver = can('documents.approve');
  const work: NavEntry[] = [
    { to: '/', label: t('nav.home'), icon: <Home size={ICON} /> },
    ...(approver && !pending && can('visibility.pipeline') ? [{ to: '/approvals', label: t('nav.approvals'), icon: <CheckSquare size={ICON} />, badge: badges.inbox }] : []),
    ...(pending ? [] : [{ to: '/documents', label: t('nav.myDocuments'), icon: <FileText size={ICON} />, badge: badges.mine }]),
    ...(approver && !pending ? [{ to: '/documents/all', label: t('nav.allDocuments'), icon: <Files size={ICON} /> }] : []),
    ...(can('tracking') ? [{ to: '/tracking', label: t('nav.tracking'), icon: <Radar size={ICON} /> }] : []),
    ...(can('archive') ? [{ to: '/archive', label: t('nav.archive'), icon: <Archive size={ICON} /> }] : []),
    ...(can('etaInvoice') && !pending ? [{ to: '/portal', label: t('nav.portal'), icon: <Landmark size={ICON} /> }] : []),
    ...(can('communication.dm') ? [{ to: '/inbox', label: t('nav.inbox'), icon: <Mail size={ICON} />, badge: badges.dms }] : []),
  ];
  const insight: NavEntry[] = [
    ...(can('dashboards') && can('reports.view.summary') ? [{ to: '/dashboards', label: t('nav.dashboards'), icon: <PieIcon size={ICON} /> }] : []),
    ...(can('budgets') || can('dashboards') ? [{ to: '/budgets', label: t('nav.budgets'), icon: <PieIcon size={ICON} /> }] : []),
    ...(can('monitoring') || can('monitoringDepartment') ? [{ to: '/monitoring', label: t('nav.monitoring'), icon: <Users size={ICON} /> }] : []),
  ];
  const administration = buildAdministration(t, can, badges.pendingChanges);
  const accountLevel: NavEntry[] = [
    { to: '/notifications', label: t('nav.notifications'), icon: <Bell size={ICON} />, badge: badges.notes },
    { to: '/settings/notifications', label: t('nav.notificationPrefs'), icon: <SlidersHorizontal size={ICON} /> },
    ...(can('admin.integrations') || can('integrations.ownAccount') || (profile?.integrations?.usable ?? 0) > 0
      ? [{ to: '/settings/integrations', label: t('nav.integrations'), icon: <Plug size={ICON} /> }] : []),
    { to: '/settings/signatures', label: t('nav.signatures'), icon: <PenLine size={ICON} /> },
    { to: '/settings/guide', label: t('nav.guide'), icon: <BookOpen size={ICON} /> },
    { to: '/settings/account', label: t('nav.account'), icon: <UserRound size={ICON} /> },
  ];
  return { work, insight, administration, accountLevel };
}

function buildAdministration(t: TFunction, can: Can, pendingChanges?: number): NavEntry[] {
  const canAdminister = can('manageSites') || can('manageUserRoles') || can('manageDocuments') || can('manageAccess') ||
    can('admin.integrations') || can('integrations.ownAccount') || can('configTransfer') || can('viewAudit') || can('security.ownAudit') ||
    can('manageDelegations') || can('delegations.selfRequest') || can('users.suspend') || can('users.resetPassword') ||
    can('security.sessions') || can('security.resetTwoFactor');
  const canSeeUsers = can('manageUserRoles') || can('users.suspend') || can('users.resetPassword') || can('security.sessions') || can('security.resetTwoFactor');
  return canAdminister
    ? [
        { to: '/settings', label: t('nav.administration'), icon: <ShieldCheck size={ICON} />, badge: pendingChanges },
        ...(canSeeUsers ? [{ to: '/settings/users', label: t('nav.users'), icon: <UserRound size={ICON} /> }] : []),
      ]
    : [];
}

export type SidebarData = ReturnType<typeof useSidebarData>;
