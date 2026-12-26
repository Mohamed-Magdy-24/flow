import { ArrowLeftRight, ChevronsLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Avatar } from '../../design-system/components';
import { useScrollIndicator } from '../../shared/hooks/useScrollIndicator';
import { useAuth } from '../../shared/auth/AuthContext';

type Profile = ReturnType<typeof useAuth>['profile'];
type ScrollIndicator = ReturnType<typeof useScrollIndicator>;

export function SidebarFooter({
  profile, collapsed, onToggleCollapsed, onSignOut, railBar,
}: {
  profile: Profile;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onSignOut: () => void;
  railBar: ScrollIndicator;
}) {
  const { t } = useTranslation();
  return <>
    <div className="sidebar__spacer" />
    {profile && <div className="userbox">
      <span className="userbox__avatar">
        <Avatar name={profile.fullName} userId={profile.id} hasPhoto={profile.hasAvatar} />
        <span className="userbox__online" aria-hidden="true" />
      </span>
      <div className="userbox__meta">
        <div className="userbox__name">{profile.fullName}</div>
        <div className="userbox__role">{profile.roles.length === 0 ? t('access.pending') : t(`roles.${profile.roles.find((role) => role !== 'standard_user') ?? 'standard_user'}`)}</div>
      </div>
      <button type="button" className="userbox__switch" aria-label={t('topbar.signOut')} title={t('topbar.signOut')} onClick={onSignOut}>
        <ArrowLeftRight size={15} />
      </button>
    </div>}
    <footer className="sidebar__foot">
      <div className="sidebar__copy">{t('app.copyright')}</div>
      <div className="sidebar__note">{t('app.note')}</div>
    </footer>
    <button type="button" className="sidebar__collapse" onClick={onToggleCollapsed} aria-expanded={!collapsed}
      aria-label={collapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')}
      title={collapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')}>
      <span className="sidebar__collapse-icon" aria-hidden="true"><ChevronsLeft size={16} /></span>
      <span className="sidebar__collapse-label">{collapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')}</span>
    </button>
    {railBar.visible && <span className="sidebar__bar" style={{ top: railBar.top, left: railBar.left, height: railBar.height }} aria-hidden="true" />}
  </>;
}
