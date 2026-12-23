import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from './AppShell';

vi.mock('../shared/auth/AuthContext', () => ({ useAuth: () => ({ signOut: vi.fn() }) }));
vi.mock('./Sidebar', () => ({
  Sidebar: ({ collapsed, onToggleCollapsed }: { collapsed: boolean; onToggleCollapsed: () => void }) => (
    <button type="button" data-collapsed={collapsed} onClick={onToggleCollapsed}>
      toggle rail
    </button>
  ),
}));
vi.mock('./Topbar', () => ({
  Topbar: ({ onMenu }: { onMenu: () => void }) => (
    <button type="button" onClick={onMenu}>
      menu
    </button>
  ),
}));

function renderShell() {
  return render(
    <MemoryRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<div>page</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('app shell rail state', () => {
  beforeEach(() => {
    localStorage.clear();
    window.scrollTo = vi.fn();
  });

  it('collapses, expands, and remembers the choice', () => {
    const { container, unmount } = renderShell();
    expect(container.querySelector('.shell')?.getAttribute('data-collapsed')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'toggle rail' }));
    expect(container.querySelector('.shell')?.getAttribute('data-collapsed')).toBe('true');
    expect(localStorage.getItem('flow.sidebarCollapsed')).toBe('1');
    unmount();
    const again = renderShell();
    expect(again.container.querySelector('.shell')?.getAttribute('data-collapsed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'toggle rail' }));
    expect(localStorage.getItem('flow.sidebarCollapsed')).toBe('0');
  });

  it('locks background scroll while the phone drawer is open', () => {
    renderShell();
    fireEvent.click(screen.getByRole('button', { name: 'menu' }));
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.click(screen.getByRole('button', { name: 'menu' }));
    expect(document.body.style.overflow).toBe('');
  });
});
