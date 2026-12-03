import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useAuth } from '../shared/auth/AuthContext';
import './AppShell.css';

export function AppShell() {
  const [open, setOpen] = useState(false);
  const { signOut } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  return (
    <div className="shell">
      <Sidebar open={open} onNavigate={() => setOpen(false)} onSignOut={() => void signOut()} />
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
