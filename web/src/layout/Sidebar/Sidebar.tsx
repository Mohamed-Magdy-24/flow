import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useScrollIndicator } from '../../shared/hooks/useScrollIndicator';
import { SidebarHeader } from './SidebarHeader';
import { SidebarFooter } from './SidebarFooter';
import { SidebarNavigation } from './SidebarNavigation';
import { useSidebarData } from './useSidebarData';

export function Sidebar({
  open, collapsed, onToggleCollapsed, onNavigate, onSignOut,
}: {
  open: boolean;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onNavigate: () => void;
  onSignOut: () => void;
}) {
  const data = useSidebarData();
  const [term, setTerm] = useState('');
  const [navOpen, setNavOpen] = useState(false);
  const navigate = useNavigate();
  const rail = useRef<HTMLElement>(null);
  const railBar = useScrollIndicator(rail);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const query = term.trim();
    if (!query) return;
    onNavigate();
    navigate(`/documents/all?q=${encodeURIComponent(query)}`);
  };
  return <aside className="sidebar" data-open={open} data-collapsed={collapsed} ref={rail}>
    <SidebarHeader activeSite={data.activeSite} setActiveSite={data.setActiveSite} canSeeAllSites={data.canSeeAllSites}
      term={term} setTerm={setTerm} collapsed={collapsed} onToggleCollapsed={onToggleCollapsed} onSubmit={submit} />
    <SidebarNavigation
      collapsed={collapsed} pending={data.pending} creatable={data.creatable} navModules={data.navModules}
      navOpen={navOpen} setNavOpen={setNavOpen} onToggleCollapsed={onToggleCollapsed} onNavigate={onNavigate}
      work={data.work} insight={data.insight} administration={data.administration} accountLevel={data.accountLevel}
    />
    <SidebarFooter profile={data.profile} collapsed={collapsed} onToggleCollapsed={onToggleCollapsed}
      onSignOut={onSignOut} railBar={railBar} />
  </aside>;
}
