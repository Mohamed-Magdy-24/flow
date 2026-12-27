import { useEffect } from 'react';
import { useViewModelState } from '../shared/hooks/useViewModelState';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useAuth } from '../shared/auth/AuthContext';
import { useScrollLock } from '../shared/hooks/useScrollLock';
import './AppShell.css';

const COLLAPSED_KEY = 'flow.sidebarCollapsed';

function storedCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

interface AppShellView { open: boolean; collapsed: boolean }

export function AppShell() {
  // Phone: the rail is a drawer (open). Desktop: the rail collapses to an icon
  // strip (collapsed, remembered). The two states never fight: collapsed only
  // styles the rail above the drawer breakpoint, and the drawer only exists
  // below it.
  const { state, setter } = useViewModelState<AppShellView>(() => ({ open: false, collapsed: storedCollapsed() }));
  const { open, collapsed } = state;
  const setOpen = setter('open'); const setCollapsed = setter('collapsed');
  const { signOut } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => {
    setOpen(false);
    // A screen opens at its own top; keeping the old scroll offset leaves its title under the bar.
    window.scrollTo({ top: 0, left: 0 });
  }, [pathname, setOpen]);
  // Growing past the drawer breakpoint (rotate, resize, dock) must not leave a
  // phantom open drawer locking the desktop page behind it.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const wide = window.matchMedia('(min-width: 901px)');
    const onChange = (e: MediaQueryListEvent) => e.matches && setOpen(false);
    wide.addEventListener('change', onChange);
    return () => wide.removeEventListener('change', onChange);
  }, [setOpen]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, setOpen]);
  // While the drawer is open the page behind it does not scroll; the rail itself does.
  useScrollLock(open);
  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSED_KEY, c ? '0' : '1');
      } catch {
        // Private mode: the rail still collapses for this session.
      }
      return !c;
    });
  return (
    <div className="shell" data-collapsed={collapsed}>
      <Sidebar
        open={open}
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
        onNavigate={() => setOpen(false)}
        onSignOut={() => void signOut()}
      />
      <div className="scrim" data-open={open} onClick={() => setOpen(false)} />
      <div className="main">
        <Topbar onMenu={() => setOpen((o) => !o)} />
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
